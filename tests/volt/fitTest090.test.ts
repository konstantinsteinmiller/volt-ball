// @ts-nocheck — drives engine internals the JS modules do not type
// The 0.9.0 fit test follow-ups (reports/p4d-events-0.9.0, actions 1–5 and 7, and its analytics gaps; owner, 8 Dec 2026):
//  - Spark's guardian: a lightning curtain in front of it the ball cannot pass, fire turns toward it, the sealed gate is a shut door;
//  - Gap Run: the mid drop moved out of the lessons (the armor yard itself left with the first-hour redesign);
//    the Storm Flutter fights for the gate (3 points, rests on the floor between its moves);
//  - analytics: gate / first_shot / clear / room / hook dropshot|dropdeath / mini.
import { describe, expect, it } from 'vitest'
import { LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js'
import { FLUTTER } from '@/game/volt/flutter.js'
import { GAP as GAP_AT } from '@/game/volt/firstHour.js'
import { dropSpots } from '@/game/volt/hooks.js'
import { Analytics } from '@/game/volt/analytics.js'
import { TUNING } from '@/game/volt/tuning.js'
import { ATTRACT } from '@/game/volt/game.js'
import { DT, makeGame } from './bossBot'

const SPARK = LEVELS.findIndex((l) => l.id === 1)
const GAP = LEVELS.findIndex((l) => l.id === 14)
const run = (g, secs, ctl = () => ({})) => {
  let prev = false
  for (let t = 0; t < secs && g.phase === 'playing'; t += DT) {
    const c = ctl(g, t) || {}
    g.uiMove = c.move || 0
    g.dbgHold.beam = !!c.beam
    if (c.jump && !prev) g._jumpInput()
    prev = !!c.jump
    g._step(DT)
  }
}
const withLog = (g) => { const log = []; g.an = new Analytics((c, w, a) => log.push(`${c}/${w}/${a}`)); g.an.levelStart(g.prism_state.currentLevel + 1, []); return log }

describe("Spark's guardian: a curtain the ball cannot pass (report action 1)", () => {
  it('a running jump at the tank ends in front of it, facing it — never past it', () => {
    const g = makeGame(SPARK); g.introT = 0
    const t = g.world.enemies.find((e) => e.guardian)
    g.player.x = t.x - 360; g.player.y = 720 - g.player.h; g.player.vx = 0
    // hold right and jump, again and again, with a double jump at the top of each
    run(g, 6, (g2, s) => ({ move: 1, jump: (s % 0.6) < 0.05 || ((s % 0.6) > 0.25 && (s % 0.6) < 0.3) }))
    expect(g.player.x + g.player.w).toBeLessThanOrEqual(t.x)
    expect(t.alive).toBe(true)
  })
  it('the curtain covers the whole height in front of it, and goes with it', () => {
    const g = makeGame(SPARK)
    const t = g.world.enemies.find((e) => e.guardian)
    const [c] = g.world.curtains()
    expect(c.x + c.w).toBeLessThanOrEqual(t.x)
    expect(c.y).toBeLessThan(g.world.top - 100)
    expect(c.y + c.h).toBe(t.y + t.h)
    t.alive = false
    expect(g.world.curtains().length).toBe(0)
  })
  it('the sealed gate is a shut door while the guardian stands, open with it gone', () => {
    const g = makeGame(SPARK)
    const gate = g.world.sealedGate(), x = g.world.exit
    expect(gate.x).toBe(x.x); expect(gate.y + gate.h).toBe(x.y + x.h); expect(gate.y).toBeLessThan(0)
    g.world.enemies.find((e) => e.guardian).alive = false
    expect(g.world.sealedGate()).toBe(null)
  })
  it('a shot let go with the guardian behind the ball goes at the guardian', () => {
    const g = makeGame(SPARK); g.introT = 0
    const t = g.world.enemies.find((e) => e.guardian)
    // (the ball stands past it: only a bug could put it there now, so put it there by hand)
    g.player.x = t.x + t.w + 40; g.player.y = t.y + t.h - g.player.h; g.player.facing = 1
    const hp = t.hp
    run(g, 0.4, () => ({ beam: true })); run(g, 0.2, () => ({}))
    expect(g.player.facing).toBe(-1)
    expect(t.hp < hp || !t.alive).toBe(true)
  })
  it('analytics: the curtain, the gate opening', () => {
    const g = makeGame(SPARK); g.introT = 0
    const log = withLog(g)
    const t = g.world.enemies.find((e) => e.guardian)
    g.player.x = t.x - 120; g.player.y = 720 - g.player.h
    run(g, 1.5, () => ({ move: 1 }))
    expect(log).toContain('gate/S01/curtain')
    t.alive = false
    run(g, 0.1)
    expect(log).toContain('gate/S01/open')
  })
})

describe("Gap Run's mid drop (report action 3)", () => {
  // (the armor yard and its shielded walker left Gap Run with the first-hour redesign: the full charge's lesson is Generator
  // Yard's turret now — charge.test.ts — and no shielded foe stands before the Gunner)
  it('lands in the open between the tunnel and the gap: a plain drone, never over a lesson', () => {
    const l = LEVELS[GAP], drops = dropSpots(l)
    const mid = drops.find((d) => d.kind !== 'carrier')
    expect(mid.kind).toBe('float')
    const p = (mid.x - l.spawn.x) / (l.exit.x + l.exit.w / 2 - l.spawn.x)
    expect(p).toBeGreaterThan(0.3); expect(p).toBeLessThan(0.45)
    expect(mid.x).toBeGreaterThan(GAP_AT.tunnel[1]); expect(mid.x).toBeLessThan(GAP_AT.gap[0] - 300)
    for (const z of l.zaps) expect(Math.abs(z.x - mid.x)).toBeGreaterThan(250)
  })
})

describe("The Storm Flutter at Gap Run's gate (report action 5)", () => {
  const atYard = () => {
    const g = makeGame(GAP); g.introT = 0
    const f = g.world.enemies.find((e) => e.type === 'flutter')
    g.player.x = (f.ax0 + f.ax1) / 2; g.player.y = f.floor - g.player.h; g.player.volt = 100
    return { g, f }
  }
  it('holds the gate: a guardian with three points, waiting off screen until the ball comes into its yard', () => {
    const g = makeGame(GAP)
    const f = g.world.enemies.find((e) => e.type === 'flutter')
    expect(f.guardian).toBe(true); expect(f.points).toBe(3); expect(g.world.exitLocked).toBe(true)
    expect(f.state).toBe('wait')
    expect(g.world.enemies.some((e) => e.type === 'shielded' && e.guardian)).toBe(false) // (the walker that held the gate is gone)
    expect(f.rests.every((r) => r > f.ax0 && r < f.ax1)).toBe(true)
    expect(Math.max(...f.rests)).toBeLessThan(g.world.exit.x)
  })
  it('a full charge takes a point, smaller hits chip one off after about four taps, and the last one sends it off and opens the gate', () => {
    const { g, f } = atYard()
    run(g, 2)
    expect(f.state).not.toBe('wait')
    f.state = 'rest'; f.iframe = 0
    g.world.damageEnemy(f, TUNING.beamMaxDmg, 'max')
    expect(f.points).toBe(2)
    g.world.damageEnemy(f, TUNING.beamMaxDmg, 'max') // (untouchable for a moment after a point)
    expect(f.points).toBe(2)
    f.iframe = 0
    let taps = 0
    while (f.points === 2 && taps < 20) { g.world.damageEnemy(f, TUNING.beamTapDmg, 'beam'); taps++ }
    expect(taps).toBeLessThanOrEqual(5)
    f.iframe = 0
    g.world.damageEnemy(f, TUNING.beamMaxDmg, 'max')
    expect(f.points).toBe(0); expect(f.guardian).toBe(false)
    run(g, 0.1)
    expect(g.world.exitLocked).toBe(false)
    run(g, 3)
    expect(f.alive).toBe(false)
  })
  it('it rests on the floor, at the ball\'s height, long enough for a full charge from a standstill — and the icon hops over it', () => {
    const { g, f } = atYard()
    let rest = 0, longest = 0, hintSeen = false
    run(g, 30, () => {
      if (f.state === 'rest') { rest += DT; longest = Math.max(longest, rest); expect(f.y + f.h).toBe(f.floor) } else rest = 0
      if (g._flutterHint && !g._flutterHint.hidden) hintSeen = true
      return {}
    })
    expect(longest).toBeGreaterThan(TUNING.beamMaxHold + 1)
    expect(hintSeen).toBe(true)
  })
  it('a player who only charges and lets go while it rests beats it in about a minute, without dying', () => {
    const { g, f } = atYard()
    const log = withLog(g)
    let deaths = 0
    const die = g._die.bind(g); g._die = () => { deaths++; die() }
    let t = 0
    for (; t < 90 && f.points > 0; t += DT) {
      const full = g.skills.beamCharge >= TUNING.beamMaxHold - 0.01
      const fire = full && f.state === 'rest'
      g.uiMove = 0; g.dbgHold.beam = !fire
      g._step(DT)
      if (g.player.volt < 40) g.player.volt = 100 // (a real player picks up the yard's capsules)
    }
    expect(f.points).toBe(0)
    expect(t).toBeLessThan(75)
    expect(deaths).toBe(0)
    expect(log).toEqual(expect.arrayContaining(['mini/S02/enter', 'mini/S02/p2', 'mini/S02/p1', 'mini/S02/won']))
  })
  it('its moves are telegraphed: a lane before a dive, a ring on the floor before a strike', () => {
    const { g, f } = atYard()
    const seen = new Set()
    // (no strike before its first point is lost: 0.9.1 report, action D — fitTest091)
    f.points = 2
    run(g, 40, () => { g.player.volt = 100; if (f.state === 'diveTel') { expect(f.lane).toBeTruthy(); seen.add('dive') } if (f.strike && !f.strike.hit) seen.add('strike'); if (f.state === 'feathers') seen.add('feathers'); return {} })
    expect([...seen].sort()).toEqual(['dive', 'feathers', 'strike'])
  })
})

// (Conductor's climb — the conduit and the ferry, report action 4 — left the run with its stage: firstHour.js)

describe('analytics gaps (report: "Analytics gaps to close before the next fit test")', () => {
  it('first_shot carries the stage and how far along it', () => {
    const g = makeGame(SPARK); g.introT = 0
    const log = withLog(g)
    run(g, 0.3, () => ({ beam: true })); run(g, 0.2)
    expect(log.filter((e) => e.startsWith('first_shot/'))).toEqual(['first_shot/S01/p0'])
  })
  it('clear / S02 / banner is sent when Spark hands over to Gap Run', () => {
    const g = makeGame(SPARK); g.introT = 0
    const log = withLog(g)
    g.ui.stageClear = () => {}
    g._win(false)
    expect(log).toContain('clear/S02/banner')
  })
  it('a dropped foe shot down is hook / dropshot', () => {
    const g = makeGame(GAP); g.introT = 0
    const log = withLog(g)
    const d = g.world.drops.find((q) => q.kind === 'float')
    g.player.x = d.x - 500; g.player.y = 640 - g.player.h - 200
    run(g, 6, () => { g.player.x = d.x - 500; g.player.vy = 0; g.player.y = 600; g._view = { camX: g.player.cx - 400, camY: 80, w: 1000, h: 640 }; return {} })
    expect(d.foe).toBeTruthy()
    d.foe.alive = false
    run(g, 0.1)
    expect(log).toContain('hook/S02/dropshot')
  })
  it('every label keeps to two digit runs (the SDK refuses three)', () => {
    for (const e of ['gate/S01/knock', 'first_shot/S01/p30', 'clear/S02/banner', 'room/S04/r3', 'hook/S02/dropdeath', 'mini/S02/p2']) expect((e.match(/\d+/g) || []).length).toBeLessThanOrEqual(2)
  })
})

describe('a clear is a launch, not a stop (report action 2)', () => {
  it('the next stage starts with the ball already rolling the way it goes', () => {
    const g = makeGame(GAP); g.introT = 0
    g.launchIn()
    expect(g.player.vx).toBeGreaterThan(TUNING.runSpeed)
    const x0 = g.player.x
    run(g, 0.5)
    expect(g.player.x - x0).toBeGreaterThan(80)
  })
})

describe('the desktop attract loop (report action 7)', () => {
  it('after ATTRACT.after s on Spark without a press, a ghost rolls ahead and back; the first press ends it', () => {
    const g = makeGame(SPARK); g.introT = 0; g.touchPlay = false
    expect(g._attractState()).toBe(null)
    g._idleT = ATTRACT.after + ATTRACT.period * 0.5
    const far = g._attractState()
    expect(far.x - (g.world.spawn.x + g.player.w / 2)).toBeCloseTo(ATTRACT.reach, 0)
    g._idleT = ATTRACT.after + ATTRACT.period
    expect(g._attractState().x).toBeCloseTo(g.world.spawn.x + g.player.w / 2, 0)
    g._jumpInput()
    expect(g._attractState()).toBe(null)
  })
  it('not on a touch screen, and not on later stages', () => {
    const g = makeGame(SPARK); g.touchPlay = true; g._idleT = 10
    expect(g._attractState()).toBe(null)
    const h = makeGame(GAP); h.touchPlay = false; h._idleT = 10
    expect(h._attractState()).toBe(null)
  })
})
