// @ts-nocheck — drives engine internals the JS modules do not type
// The 0.9.1 fit test follow-ups (reports/p4d-events-0.9.1, actions A–F; owner, 9 Dec 2026: "only platform level structures that
// help keeping the player surprised and entertained"):
//  A. Generator Yard: short, with nothing Spark has shown (its fan climb and old yard left with the first-hour redesign);
//  B. every climb's summit: its way out stands by the far wall on either frame, and a lift rises after ROOM_HELP seconds;
//  C. Spark: a power line across the empty run-in, from the high slab over the first walker to the hop step;
//  D. the Storm Flutter: no strike before its first point, a softer dive, and capsules from each landing and each point;
//  E. a burst switch left dark for ROOM_HELP seconds beats through its wall (Generator Yard's door since the first-hour redesign);
//  F. Spark's guardian: after the second curtain bump it rolls a step toward the ball and the shot's icon flares.
import { describe, expect, it } from 'vitest'
import { LEVELS, SPARK_OPEN as SO, sparkX as X } from '@/game/volt/levels.js'
import { FLUTTER, flutterHit } from '@/game/volt/flutter.js'
import { ROOM_HELP } from '@/game/volt/towers.js'
import { GATE_ROLL } from '@/game/volt/game.js'
import { DT, makeGame } from './bossBot'

const SPARK = LEVELS.findIndex((l) => l.id === 1)
const GAP = LEVELS.findIndex((l) => l.id === 14)
const YARD = LEVELS.findIndex((l) => l.id === 15)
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
const quiet = (g) => { g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.() }

// B. (the summit's block, low step and lift by the far wall) was replaced by the 0.9.2 report's doorway and shutter: fitTest092.test.ts

describe('A. Generator Yard: short, and nothing Spark or Gap Run has shown', () => {
  // (its fan climb and the old yard left with the first-hour redesign — firstHour.js: the stage is the burst and the robot now;
  // the storm fan stands at the end of Gap Run's canyon, fitTest092.test.ts)
  it('one generator and two armored turrets in the whole stage, no climb, no passage cut in', () => {
    const l = LEVELS[YARD]
    expect(l.towers || []).toEqual([]); expect(l.passages || []).toEqual([])
    const foes = l.enemies.filter((e) => e.type !== 'flutter')
    const turrets = foes.filter((e) => e.type === 'shooter')
    expect(turrets.length).toBeLessThanOrEqual(2)
    expect(foes.filter((e) => !e.dozy).length).toBeLessThanOrEqual(9) // (the nest's five sleepers never wake)
    expect(l.breakables.filter((b) => b.machine)).toHaveLength(1)
    expect(l.mechs).toHaveLength(1)
  })
})

// (the numbers are Spark's own; `X` adds the lead of the first ride that stands before the stage now: firstHour.js SPARK_RIDE)
describe('C. Spark: the power line over the run-in', () => {
  it('rolling off the high slab, the cable catches the ball, carries it over the first walker and sets it down before the low gate', () => {
    const g = makeGame(SPARK); quiet(g)
    const r = g.world.rails[0], walker = g.world.enemies.find((e) => e.x > X(1100) && e.x < X(1400))
    expect(r).toBeTruthy(); expect(walker).toBeTruthy()
    g.player.reset(X(800), 580 - 42, 1)
    const v0 = g.player.volt
    let rode = false, landed = null
    run(g, 3, (gg) => {
      const p = gg.player
      if (p.grind) rode = true
      if (rode && !p.grind && p.onGround && landed == null) landed = p.cx
      return { move: 1 }
    })
    expect(rode).toBe(true)
    expect(landed).toBeGreaterThan(SO + 420); expect(landed).toBeLessThan(SO + 560)
    expect(g.player.alive).toBe(true)
    expect(g.player.volt).toBeGreaterThanOrEqual(v0 - 2) // (the walker never touched it: a bump costs far more than the roll's own drain)
  })
  it('the cable hangs clear of the walker and over the third slab', () => {
    const l = LEVELS[SPARK], r = l.rails[0]
    const y = (x) => r.y0 + ((x - r.x0) / (r.x1 - r.x0)) * (r.y1 - r.y0)
    const w = l.enemies.find((e) => e.x > X(1100) && e.x < X(1400))
    for (const x of [w.x1 ?? w.x, w.x2 ?? w.x]) expect(y(x)).toBeLessThan(w.y - 20) // (the ball rides on top of it)
    expect(y(X(1010))).toBeLessThan(630 - 20)
  })
})

describe('D. the Storm Flutter feeds the fight', () => {
  const atYard = () => {
    const g = makeGame(GAP); quiet(g)
    const f = g.world.enemies.find((e) => e.type === 'flutter')
    g.player.x = (f.ax0 + f.ax1) / 2; g.player.y = f.floor - g.player.h; g.player.volt = 100
    return { g, f }
  }
  it('dives for 10, not 14', () => {
    expect(FLUTTER.diveDmg).toBe(10)
    const { f } = atYard()
    expect(f.contact).toBe(10)
  })
  it('no lightning strike before it has lost its first point', () => {
    const { g, f } = atYard()
    let struck = false
    run(g, 45, () => { g.player.volt = 100; if (f.strike) struck = true; return {} })
    expect(f.points).toBe(3)
    expect(struck).toBe(false)
  })
  it('its landing to rest shakes a capsule loose that flies to the ball', () => {
    const { g, f } = atYard()
    let before = -1, after = -1
    run(g, 30, () => {
      g.player.volt = 100
      if (before < 0 && f.state === 'glide') before = g.world.capsules.filter((c) => c.alive !== false && !c.taken).length
      if (before >= 0 && after < 0 && f.state === 'rest') after = g.world.capsules.filter((c) => c.alive !== false && !c.taken).length
      return {}
    })
    expect(before).toBeGreaterThanOrEqual(0)
    expect(after - before).toBe(1)
    expect(g.world.capsules.some((c) => c.homeT != null)).toBe(true)
  })
  it('every point it loses knocks two capsules out', () => {
    const { g, f } = atYard()
    run(g, 3, () => ({}))
    while (f.state === 'wait' || f.state === 'enter') run(g, 0.2, () => ({}))
    f.iframe = 0
    const n0 = g.world.capsules.length
    flutterHit(g.world, f, 999, 'max')
    run(g, 0.05, () => ({}))
    expect(f.points).toBe(2)
    expect(g.world.capsules.length - n0).toBeGreaterThanOrEqual(2)
  })
})

describe("E. Generator Yard's door: a dark switch beats through it, then the storm throws it", () => {
  const atDoor = () => {
    const g = makeGame(YARD); quiet(g); g.world.enemies = []
    const sw = g.world.switches.find((s) => s.burst && s.door === 'yard')
    const door = g.world.doors.find((d) => d.id === 'yard')
    g.player.reset(door.x - 150, 720 - 42, 1)
    return { g, sw, door }
  }
  it('after its own 6 s near it (the stage switches elsewhere take ROOM_HELP), still off, it starts to beat; not before', () => {
    const { g, sw } = atDoor()
    expect(g.world.level.gentle).toBe(true)
    expect(sw.helpAfter).toBe(6); expect(sw.helpAfter).toBeLessThan(ROOM_HELP)
    run(g, sw.helpAfter - 1, () => { g.player.volt = 100; return {} })
    expect(sw.help).toBeFalsy()
    run(g, 1.5, () => { g.player.volt = 100; return {} })
    expect(sw.help).toBe(true)
    expect(sw.on).toBe(false) // (it shows the way, it does not open the door yet)
  })
  it('a ball still there `auto` seconds later has the storm throw the switch: the door opens (no stage before the Gunner has a wall)', () => {
    const { g, sw, door } = atDoor()
    expect(sw.auto).toBe(4) // (10 s in all: the bot playtest's novice stood 18 s here)
    run(g, sw.helpAfter + sw.auto - 1, () => { g.player.volt = 100; return {} })
    expect(door.open).toBe(false)
    run(g, 1.5, () => { g.player.volt = 100; return {} })
    expect(sw.on).toBe(true)
    expect(door.open).toBe(true)
  })
  it('one burst from before the door opens it at once', () => {
    const { g, door } = atDoor()
    g.player.reset(door.x - 60, 720 - 42, 1)
    run(g, 0.1)
    g.dbgHold.radial = true; run(g, 0.05); g.dbgHold.radial = false; run(g, 0.4)
    expect(door.open).toBe(true)
  })
  it('a ball that stays away never sets it off', () => {
    const { g, sw } = atDoor()
    g.player.reset(sw.x - 1300, 720 - 42, 1)
    run(g, ROOM_HELP + sw.auto + 2, () => { g.player.volt = 100; return {} })
    expect(sw.help).toBeFalsy(); expect(sw.on).toBe(false)
  })
})

describe("F. Spark's guardian steps up after the second curtain bump", () => {
  it('one bump: nothing; two: the tank and its curtain roll a step toward the ball and the shot icon flares', () => {
    const g = makeGame(SPARK); quiet(g)
    const t = g.world.enemies.find((e) => e.guardian), x0 = t.x, hint = g.world.chargeHints.find((h) => h.bounce), hx = hint.x
    const bump = () => {
      const [c] = g.world.curtains()
      g.player.reset(c.x - 120, 720 - 42, 1)
      run(g, 0.9, () => { g.player.volt = 100; return { move: 1 } })
      run(g, 1.2, () => ({}))
    }
    bump()
    expect(g._curtainBumps).toBe(1); expect(t.x).toBe(x0)
    bump()
    expect(g._curtainBumps).toBeGreaterThanOrEqual(GATE_ROLL.bumps)
    expect(t.x).toBeCloseTo(x0 - GATE_ROLL.step, 3)
    expect(hint.x).toBeCloseTo(hx - GATE_ROLL.step, 3)
    expect(hint.flareT).toBeGreaterThan(0)
    expect(g.world.curtains()[0].x + g.world.curtains()[0].w).toBeLessThanOrEqual(t.x)
  })
})
