// @ts-nocheck — drives engine internals the JS modules do not type
// The 0.10.1 / 0.10.3 fit test follow-ups (reports/p4d-events-0.10.3; owner, 13 Dec 2026). The Gunner's (action A) are in
// bossFight.test; here:
//  C. Spark's middle, fewer stops between the walker and the ledge (lost 17 % of all sessions, twice 0.9.3), and on a touch screen
//     the jump button flashes as soon as the ball pushes against a step one jump clears (10.5 % of phone sessions stood there);
//  D. Gap Run: the soft field shorts out after 4 s, and on a touch screen the dash button flashes while the field's tip is up;
//  E. the hook: the lightning sets the ball on the first cable, already riding (firstHour.test: the ride itself), and the Storm
//     Flutter dives in, takes the big capsule from under its nose, cackles and makes off right, inside the first 5 s.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { LEVELS } from '@/game/volt/levels.js'
import { SPARK, SPARK_RIDE as R, sparkX } from '@/game/volt/firstHour.js'
import { SNATCH, snatchAt } from '@/game/volt/hooks.js'
import { ARM, JUMP_WAIT, JUMP_WAIT_TOUCH } from '@/game/volt/tutorial.js'
import { tipCoach } from '@/game/volt/tips.js'
import { Analytics } from '@/game/volt/analytics.js'
import { DT, makeGame } from './bossBot'

const SPARK_AT = LEVELS.findIndex((l) => l.id === 1)
const GAP_AT = LEVELS.findIndex((l) => l.id === 14)
const FLOOR = 720
const run = (g, secs, ctl = () => ({})) => {
  let prev = false
  for (let t = 0; t < secs && g.phase === 'playing'; t += DT) {
    const c = ctl(g, t) || {}
    g.uiMove = c.move || 0
    if (c.jump && !prev) g._jumpInput()
    prev = !!c.jump
    g._step(DT)
  }
}

describe("C. Spark's middle: fewer stops", () => {
  const l = LEVELS[SPARK_AT]
  it('nothing stands on the floor between the run-in walker and the low gate (the step that stood there is gone)', () => {
    const steps = l.platforms.filter((p) => !p.wall && p.y > FLOOR - 120 && p.y < FLOOR && p.x > sparkX(1300) && p.x < sparkX(1590))
    expect(steps).toEqual([])
  })
  it("past the crystal the airship's drone is the one foe before the double-jump ledge; its net rises after 5 s", () => {
    const between = l.enemies.filter((e) => e.x > SPARK.plug && e.x < SPARK.ledge)
    expect(between).toEqual([])
    const d = l.drops.find((q) => q.x > SPARK.plug && q.x < SPARK.ledge)
    expect(d.kind).toBe('float')
    const net = l.nets.find((q) => q.x === SPARK.ledge - 100)
    expect(net.after).toBe(5)
    const plug = l.breakables.find((b) => b.x === SPARK.plug)
    expect(plug.auto).toBe(6)
  })
  it('the jump coach (and with it the flashing jump button) comes after half a second on a touch screen, 1.2 s on keys', () => {
    expect(JUMP_WAIT_TOUCH).toBeLessThan(JUMP_WAIT)
    expect(ARM.jump({}, { pushT: JUMP_WAIT_TOUCH, touch: true })).toBe(true)
    expect(ARM.jump({}, { pushT: JUMP_WAIT_TOUCH, touch: false })).toBe(false)
    expect(ARM.jump({}, { pushT: JUMP_WAIT, touch: false })).toBe(true)
    const vue = readFileSync('src/components/volt/TouchControls.vue', 'utf8')
    expect(vue).toMatch(/data-coach="jump" :data-coaching="tutor\.coach === 'jump' \? 'flash'/)
    expect(vue).toMatch(/\[data-coaching="flash"\]\r?\n\s+animation: coach-flash/)
  })
  it('a jump off a cable is a jump: its sound, and the jump lesson learned', () => {
    const box = { rec: { v: 1, done: [], over: false } } // (the coach on: a first-timer's record)
    const g = makeGame(SPARK_AT, 1, undefined, { tutorial: { load: () => box.rec, save: (r) => { box.rec = r } } }); g.introT = 0
    let jumps = 0; g.audio.jump = () => { jumps++ }
    run(g, 0.1)
    expect(g.player.grind).toBeTruthy()
    run(g, 0.3, () => ({ jump: true }))
    expect(g.player.grind).toBeFalsy()
    expect(jumps).toBe(1)
    expect(g.tut.done.has('jump')).toBe(true)
  })
})

describe('D. Gap Run: no standing in front of a field', () => {
  it('the soft field shorts out after 4 s (32 % of the players waited out its 8)', () => {
    expect(LEVELS[GAP_AT].zaps[0]).toMatchObject({ soft: true, fuse: 4 })
  })
  it("the field's tip points at the dash, and on a touch screen the dash button flashes while it is up", () => {
    expect(tipCoach('zap')).toBe('dash')
    expect(tipCoach(null)).toBe(null)
    const vue = readFileSync('src/components/volt/TouchControls.vue', 'utf8')
    expect(vue).toMatch(/const tipDash = computed\(\(\) => tipCoach\(tipState\.id\) === 'dash'\)/)
    expect(vue).toMatch(/data-coach="dash" :data-coaching="tutor\.coach === 'dash' \|\| tipDash \? 'flash'/)
  })
})

describe('E. the Storm Flutter snatches the big capsule at the arrival', () => {
  const fresh = () => { const g = makeGame(SPARK_AT); g.introT = 0; return g }
  it('it is set up on the first run of a session, over the big capsule where the first cable lets go', () => {
    const g = fresh(), s = g.world.snatch
    expect(s).toBeTruthy()
    expect(s.cap.big).toBe(true)
    expect(s.cap.x).toBeGreaterThan(R.deck); expect(s.cap.x).toBeLessThan(R.x1)
    expect(SNATCH.dur).toBeLessThan(5) // (all of it inside the first 5 s)
    expect(snatchAt(s, SNATCH.grab).x).toBeCloseTo(s.cx, 5)
    expect(snatchAt(s, 0).x).toBeLessThan(g.player.cx) // it comes in from behind the ball...
    expect(snatchAt(s, SNATCH.dur).x).toBeGreaterThan(s.cx + 600) // ...and makes off ahead, the way on
  })
  it('the riding ball cannot take the capsule or pull it in before the bird has it, and is still short of it then; one cackle', () => {
    const g = fresh(), s = g.world.snatch, p = g.player
    let laughs = 0; g.audio.laugh = () => { laughs++ }
    let atGrab = null
    run(g, 3, (gg, t) => {
      if (atGrab == null && s.got) atGrab = { ball: p.cx, t }
      return { move: 1 } // (holding right: the ride's fastest)
    })
    expect(atGrab.t).toBeLessThan(SNATCH.grab + 0.05)
    expect(s.cx - atGrab.ball).toBeGreaterThan(60) // right under its nose, never through the ball
    expect(s.cap).toMatchObject({ taken: true, stolen: true })
    expect(laughs).toBe(1)
    expect(g.world.snatch).toBeNull()
  })
  it('its taunt is the fly-by’s ("catch me if you can"), up from the grab and gone before it is', () => {
    expect(SNATCH.talk).toBeGreaterThan(SNATCH.grab)
    expect(SNATCH.talk).toBeLessThanOrEqual(SNATCH.dur)
    const src = readFileSync('src/game/volt/render.js', 'utf8')
    expect(src).toMatch(/s\.tauntImg \|\|= bakeCallout\(TAUNT, tr\('volt\.say\.taunt'\)\)/)
  })
  it('once a session: a second run of Spark finds the capsule where it hangs, for the taking; it is sent once (hook / S01 / snatch)', () => {
    const g = fresh(), log = []
    g.an = new Analytics((c, w, a) => log.push(`${c}/${w}/${a}`)); g.an.levelStart(1, [])
    run(g, 3)
    expect(log.filter((q) => q.startsWith('hook/') && q.endsWith('/snatch'))).toHaveLength(1)
    g.loadLevel(SPARK_AT)
    expect(g.world.snatch).toBeNull()
    const big = g.world.capsules.find((c) => c.big && c.x < R.x1)
    expect(big.snatch).toBeFalsy()
    run(g, 3)
    expect(big.taken).toBe(true); expect(big.stolen).toBeFalsy()
  })
  it('a stolen capsule is not counted as collected', () => {
    const g = fresh(), log = []
    g.an = new Analytics((c, w, a) => log.push(`${c}/${w}/${a}`)); g.an.levelStart(1, g.world.capsules.filter((c) => c.x < R.lead))
    run(g, 3)
    const all = g.world.capsules.filter((c) => c.x < R.lead)
    expect(all.filter((c) => c.taken && !c.stolen)).toHaveLength(all.length - 1)
  })
})
