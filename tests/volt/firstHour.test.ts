// @ts-nocheck — the bot drives engine internals the JS modules do not type
// THE THREE STAGES BEFORE THE GUNNER (firstHour.js), walked by a bot on the real engine (stageBot.ts).
import { describe, it, expect } from 'vitest'
import { LEVELS, SPARK_OPEN } from '@/game/volt/levels.js'
import { GAP, SPARK, SPARK_RIDE, YARD, sparkX } from '@/game/volt/firstHour.js'
import { stageArt } from '@/game/volt/assetPlan.js'
import { ESCORT_ART, escortJetFrame, SNOOZE, snoozeMark } from '@/game/volt/render.js'
import ART_INDEX from '@/game/volt/art-index.json'
import { ATTRACT, NIBBLE_FLOOR } from '@/game/volt/game.js'
import { railY } from '@/game/volt/rails.js'
import { DEMOS } from '@/game/volt/tutorial.js'
import { DROP_AT, TAUNT_CLEAR } from '@/game/volt/hooks.js'
import { TUNING } from '@/game/volt/tuning.js'
import { makeGame } from './bossBot'
import { makeBot, play } from './stageBot'

const at = (id: number) => LEVELS.findIndex((l) => l.id === id)

describe('the first hour: play order', () => {
  it('is Spark, Gap Run, Generator Yard, then the Gunner', () => {
    expect(LEVELS.slice(0, 4).map((l) => l.id)).toEqual([1, 14, 15, 3])
    expect(LEVELS[3].boss).toBeTruthy()
    expect(LEVELS.some((l) => l.id === 2)).toBe(false)
  })
})

describe.each([[1, 'Spark'], [14, 'Gap Run'], [15, 'Generator Yard']])('stage %i (%s)', (id, name) => {
  it('is cleared by a player who knows every control', () => {
    const g = makeGame(at(id)), bot = makeBot('player')
    const r = play(g, bot, 400)
    console.log(name, 'player', JSON.stringify(r))
    expect(r.won).toBe(true)
  })
  it('is cleared by a player who never dashes, double jumps or bursts', () => {
    const g = makeGame(at(id)), bot = makeBot('novice')
    const r = play(g, bot, 900)
    console.log(name, 'novice', JSON.stringify(r))
    expect(r.won).toBe(true)
  })
})

// ── the beats, one by one ──────────────────────────────────────────────────────────────────────────
const DT = 1 / 120
const quiet = (g) => { g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.(); g.flyby = null }
const run = (g, secs, ctl = () => ({})) => {
  let prev = false
  for (let t = 0; t < secs && g.phase === 'playing'; t += DT) {
    const c = ctl(g, t) || {}
    g.uiMove = c.move || 0
    g.dbgHold.beam = !!c.beam; g.dbgHold.radial = !!c.radial
    if (c.jump && !prev) g._jumpInput()
    prev = !!c.jump
    if (c.dash) g._dashInput()
    g._step(DT)
  }
}

describe('the bots: how the stages play', () => {
  it('a player who knows every control never stands still for long, and loses no life before the Gunner', () => {
    for (const id of [1, 14, 15]) {
      const r = play(makeGame(at(id)), makeBot('player'), 400)
      expect(r.won, LEVELS[at(id)].name).toBe(true)
      expect(r.deaths, LEVELS[at(id)].name).toBe(0)
      expect(Math.max(0, ...r.stalls.map((s) => s.secs ?? s[1] ?? 0)), `${LEVELS[at(id)].name}: ${JSON.stringify(r.stalls)}`).toBeLessThan(6)
    }
  })
  it('a player with nothing but the stick, one jump and the shot loses no life either: every wall gives way by itself', () => {
    for (const id of [1, 14, 15]) {
      const r = play(makeGame(at(id)), makeBot('novice'), 900)
      expect(r.won, LEVELS[at(id)].name).toBe(true)
      expect(r.deaths, LEVELS[at(id)].name).toBe(0)
    }
  })
})

// owner, 12 Dec 2026: "there is now a slide right at the beginning of the game, but most players walk below it as they don't
// understand the mechanic yet. Instead of using a lightbox, let the player start on an elevated platform in level 1 and force the
// player to use the first slide by walking onto it, so he learns."
describe("Spark's first ride: the ball arrives on a cliff, and the only way off it is the cable", () => {
  const SPARK_AT = at(1), R = SPARK_RIDE, FLOOR = 720
  const fresh = (host = {}) => { const g = makeGame(SPARK_AT, 1, undefined, host); g.introT = 0; g.flyby = null; g.world.enemies = []; return g }
  /** ...and with the stage's foes left in (the walker on the wire). */
  const live = () => { const g = makeGame(SPARK_AT, 1, undefined, {}); g.introT = 0; g.flyby = null; return g }
  const first = (g) => g.world.rails.find((q) => q.walkOn)

  it('the ball arrives on the cable, just past the lip of a cliff flush with the left wall; the cable lets go before the stage’s old start (0.10.3 report: the arrival already rolling)', () => {
    const l = LEVELS[SPARK_AT], top = FLOOR - R.top
    const cliff = l.platforms.find((p) => !p.wall && p.x === 0 && p.y === top)
    expect(cliff.w).toBe(R.deck)
    expect(cliff.y + cliff.h).toBe(l.h) // (a cliff down to the stage's bottom, not a slab: there is no way under it)
    const c = l.rails.filter((q) => q.walkOn)
    expect(c).toHaveLength(1)
    expect(c[0].x0).toBeLessThan(R.deck); expect(c[0].x0).toBeGreaterThan(R.deck - 30) // it is anchored just inside the lip...
    expect(Math.abs(c[0].y0 - top)).toBeLessThanOrEqual(2) // ...on the cliff's top
    expect(c[0].x1).toBe(R.x1); expect(FLOOR - c[0].y1).toBe(R.end)
    expect(R.x1).toBeLessThan(R.lead)
    // the spawn: the ball's feet on the cable, a little past where it leaves the cliff
    expect(l.spawn.x).toBeGreaterThan(c[0].x0); expect(l.spawn.x - c[0].x0).toBeLessThanOrEqual(40)
    expect(Math.abs(l.spawn.y + 42 - railY(c[0], l.spawn.x + 17))).toBeLessThan(1)
    // the floor under it is whole: a ball that jumps off the ride falls onto flat ground, and walks on
    expect(l.platforms.some((p) => !p.wall && p.y === FLOOR && p.x <= R.deck && p.x + p.w >= R.lead)).toBe(true)
  })

  it('touching nothing, the ball rides from its first step: down the cable, through the walker on the wire, to the floor where the stage used to begin, with the ride’s capsules (the big one is the Storm Flutter’s)', () => {
    const g = live(), p = g.player, c = first(g), e = g.world.enemies.find((q) => q.onRail)
    const ride = g.world.capsules.filter((q) => q.x < R.lead)
    expect(ride.filter((q) => !q.big)).toHaveLength(3); expect(ride.filter((q) => q.big)).toHaveLength(1)
    let onAt = null, landed = null
    run(g, 4, (gg, t) => {
      if (p.grind && onAt == null) { onAt = t; expect(p.grind.rail).toBe(c) }
      if (!p.grind && p.onGround && p.y + p.h >= FLOOR - 1 && landed == null) landed = { x: p.cx, t }
      return {}
    })
    expect(onAt).not.toBe(null); expect(onAt).toBeLessThan(0.05)
    expect(landed.x).toBeGreaterThan(R.x1); expect(landed.x).toBeLessThan(sparkX(300)) // (before the knee-high block)
    expect(landed.t).toBeLessThan(2)
    expect(e.alive).toBe(false) // (the first kill, with no press)
    expect(g.stats.hits).toBe(0)
    expect(ride.filter((q) => !q.big).every((q) => q.taken && !q.stolen)).toBe(true)
    expect(ride.find((q) => q.big)).toMatchObject({ taken: true, stolen: true })
    expect(p.alive).toBe(true)
  })

  it('a walker paces the lower half of that cable, in plain sight of the cliff, its feet on the wire', () => {
    const l = LEVELS[SPARK_AT], on = l.enemies.filter((e) => e.onRail)
    expect(on).toHaveLength(1)
    expect(on[0].type).toBe('patrol') // (the plain walker: high contrast, reads as a foe at once — nothing that flies or shields)
    const c0 = l.rails.find((q) => q.walkOn)
    expect(on[0].x1).toBeGreaterThan((c0.x0 + c0.x1) / 2 - 20); expect(on[0].x2 + 40).toBeLessThan(c0.x1 - 100) // (the big capsule hangs past it)
    expect(on[0].x1 - l.spawn.x).toBeLessThan(700) // on the first screen (a phone held sideways shows ~900 units)
    // no capsule hangs inside its pace
    expect(l.capsules.filter((q) => q.x > on[0].x1 - 20 && q.x < on[0].x2 + 60 && q.y < FLOOR - 40)).toEqual([])
    const g = live(), e = g.world.enemies.find((q) => q.onRail), c = first(g)
    g.player.reset(R.lead + 300, FLOOR - 42, 1) // (off the ride: the arrival would knock it off the wire)
    let off = 0, lo = Infinity, hi = -Infinity
    run(g, 6, () => { off = Math.max(off, Math.abs(e.y + e.h - railY(c, e.x + e.w / 2))); lo = Math.min(lo, e.x); hi = Math.max(hi, e.x); return {} })
    expect(e.alive).toBe(true)
    expect(off).toBeLessThan(1)
    expect(hi - lo).toBeGreaterThan(100) // (it moves: the one thing on the first screen that does)
    expect(g.stats.hits).toBe(0) // (and it never leaves the wire)
  })

  it('the ride knocks it off the wire: the first kill costs the ball nothing, whether the ball rides, jumps, double-jumps or dashes down the cable', () => {
    for (const how of ['walk', 'jump', 'double', 'dash']) {
      const g = live(), p = g.player, e = g.world.enemies.find((q) => q.onRail)
      const caps0 = g.world.capsules.length
      let again = false, low = p.volt, rode = false, diedAt = null
      const v0 = p.volt
      run(g, 4, (gg, t) => {
        low = Math.min(low, p.volt)
        if (p.grind) rode = true
        if (!e.alive && diedAt == null) diedAt = t
        if (rode || how === 'walk') return { move: 1 }
        const lip = p.x + p.w > R.deck - 30
        if (how === 'dash') return { move: 1, dash: lip && p.onGround }
        if (p.onGround) return { move: 1, jump: lip }
        const second = how === 'double' && !again && p.vy > -60
        if (second) again = true
        return { move: 1, jump: second }
      })
      expect(e.alive, how).toBe(false)
      expect(diedAt, how).toBeLessThan(2.5)
      expect(g.stats.hits, how).toBe(0)
      expect(p.alive, how).toBe(true)
      if (how !== 'dash') expect(low, how).toBeGreaterThan(v0 - TUNING.enemyContactDrain / 2) // (a dash has its own price; a hit would have cost the whole drain)
      expect(g.world.capsules.length, how).toBeGreaterThan(caps0) // (it pays as every kill does: its capsule drops)
    }
  })

  it('...and a ball that drops onto it from above, off the cable, knocks it off as well (it never hurts)', () => {
    const g = live(), p = g.player, e = g.world.enemies.find((q) => q.onRail)
    e.x1 = e.x2 = e.x // (held still for the drop)
    p.x = e.x + e.w / 2 - p.w / 2; p.y = e.y - p.h - 60; p.vx = 0; p.vy = 0; p.onGround = false
    run(g, 0.6)
    expect(e.alive).toBe(false)
    expect(g.stats.hits).toBe(0)
    expect(p.volt).toBeGreaterThanOrEqual(TUNING.voltMax - 0.01)
  })

  it('no lightbox: nothing points at the cable, and the arrival’s ride is the cable lesson learned (the cable over the slabs raises no tip either)', () => {
    const box = { seen: [] }
    const g = fresh({ tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
    g.tut?.retire?.() // (the coach aside: it holds every tip back while it shows)
    let shown = false
    const watch = (ctl) => () => { if (g.tips.render?.id === 'rail') shown = true; return ctl }
    run(g, 3, watch({})) // the arrival's ride, no press
    expect(shown).toBe(false); expect(box.seen).toContain('rail')
    run(g, 6, watch({ move: 1 })) // on to the block under the second cable
    expect(shown).toBe(false)
    expect(g.player.cx).toBeGreaterThan(sparkX(200))
  })

  it('the idle ghosts start where the ride set the ball down: the attract loop rolls on from the ball, the move coach’s too', () => {
    const g = fresh(), p = g.player; g.touchPlay = false
    run(g, 4) // the ride, no press
    expect(p.grind).toBeFalsy(); expect(p.cx).toBeGreaterThan(R.x1)
    g._idleT = ATTRACT.after + ATTRACT.period * 0.5
    const far = g._attractState()
    expect(far.x).toBeCloseTo(p.cx + ATTRACT.reach, 0)
    expect(far.y).toBeLessThanOrEqual(FLOOR)
    g._idleT = ATTRACT.after + ATTRACT.period * 0.01
    expect(Math.abs(g._attractState().x - p.cx)).toBeLessThan(5)
    // its keycaps and the coach's "move" keys are never over the ball together (they used to lie on top of each other)
    expect(g._attractState().keys).toBe(true)
    g.tut.cur = { id: 'move' }
    expect(g._attractState().keys).toBe(false)
    g.tut.cur = null
    const demo = DEMOS.move(g.world, g.player)
    expect(demo.ok).toBe(true)
    expect(demo.frames[demo.frames.length - 1].x).toBeGreaterThan(p.cx + 200)
  })

})

describe('Spark: the jump and the shot', () => {
  const SPARK_AT = at(1)
  it('four beats: an opening with nothing that hurts, the first foe after the first 1000 units, the crumbling stones over the abyss, the gate', () => {
    // (the walker on the first cable is no threat: the ball knocks it off — "Spark's first ride" above)
    const l = LEVELS[SPARK_AT], foes = l.enemies.filter((e) => !e.onRail).map((e) => e.x).sort((a, b) => a - b)
    expect(foes[0]).toBeGreaterThan(sparkX(1000)) // (the stage's own first 1000 units, behind its first ride)
    expect(l.marks.map((m) => m.id)).toEqual(['y1', 'y2', 'y3'])
    expect(l.rails).toHaveLength(1) // (the first ride off the cliff: the stage after it is jumped, 14 Dec 2026)
    expect(l.platforms.filter((q) => q.crumble)).toHaveLength(SPARK.stones.length)
    expect(l.signs.map((s) => s.kind)).toEqual(['double'])
    expect(l.zaps || []).toEqual([]); expect(l.switches || []).toEqual([])
  })
  it('the crystal across the way: 6 s standing before it and a bolt shatters it; one tap does it at once; nothing happens while the ball is elsewhere', () => {
    const g = makeGame(SPARK_AT); quiet(g); g.world.enemies = []
    const plug = g.world.breakables.find((b) => b.x === SPARK.plug), p = g.player
    expect(plug.auto).toBe(6) // (0.10.3 report, action C: was 14)
    run(g, 20, () => { p.volt = 100; return {} }) // at the spawn
    expect(plug.alive).toBe(true)
    p.reset(SPARK.plug - 200, 678, 1)
    run(g, 5, () => { p.volt = 100; return {} })
    expect(plug.alive).toBe(true)
    run(g, 1.5, () => { p.volt = 100; return {} })
    expect(plug.alive).toBe(false)
    const h = makeGame(SPARK_AT); quiet(h); h.world.enemies = []
    h.player.reset(SPARK.plug - 200, 678, 1)
    run(h, 0.05, () => ({ beam: true })); run(h, 0.6)
    expect(h.world.breakables.find((b) => b.x === SPARK.plug).alive).toBe(false)
  })
  // owner, 14 Dec 2026: "there are no gaps in the ground or anything that is remotely dangerous or worth playing around"
  it('the ground has holes: real pits (no floor under them) in every beat after the opening, each one running jump wide', () => {
    const l = LEVELS[SPARK_AT], ground = l.platforms.filter((q) => !q.wall && !q.crumble && q.y + q.h >= l.h - 1).sort((a, b) => a.x - b.x)
    const holes = []
    for (let i = 1; i < ground.length; i++) { const a = ground[i - 1].x + ground[i - 1].w, b = ground[i].x; if (b - a > 20) holes.push([a, b]) }
    const lip = (u) => holes.some(([a]) => Math.abs(a - u) < 2)
    expect(lip(SPARK.pit1[0]) && lip(SPARK.stone[0]) && lip(SPARK.stone[2]) && lip(SPARK.ledgeEnd)).toBe(true)
    expect(holes.filter(([a]) => a > SPARK.far).length).toBeGreaterThanOrEqual(3) // (the conclusion's three: plateau, pillars, gate)
    for (const [a, b] of holes) if (a < SPARK.abyss[0] || a > SPARK.abyss[1]) expect(b - a, 'hole at ' + a).toBeLessThanOrEqual(180)
    expect(holes.filter(([a]) => a < SPARK_OPEN)).toEqual([]) // (the opening's dip has a floor: a miss there is one hop out)
  })
  it("the abyss: plain jumps at each stone's lip carry the ball over the crumbling stones to the plateau; a stone it stood on drops away and comes back", () => {
    const g = makeGame(SPARK_AT); quiet(g); g.world.enemies = []
    const p = g.player, stones = g.world.platforms.filter((q) => q.crumble)
    p.reset(SPARK.ledgeEnd - 200, 720 - SPARK.ledgeV - p.h, 1)
    let up = false, dropped = 0
    run(g, 8, () => {
      p.volt = 100
      dropped = Math.max(dropped, stones.filter((q) => q.off).length)
      if (p.onGround && p.x > SPARK.far && Math.abs(p.y + p.h - (720 - SPARK.farV)) < 2) up = true
      const ahead = g.world.platforms.some((q) => !q.off && !q.wall && p.x + p.w + 14 >= q.x && p.x + p.w + 14 <= q.x + q.w && Math.abs(q.y - (p.y + p.h)) < 4)
      return up ? {} : { move: 1, jump: p.onGround && !ahead }
    })
    expect(up).toBe(true)
    expect(p.alive).toBe(true)
    expect(dropped).toBeGreaterThanOrEqual(1)
    run(g, TUNING.crumbleBack + 1)
    expect(stones.every((q) => !q.off)).toBe(true)
  })
  it('a fall into the abyss costs two seconds: the ball is back on the ledge it jumped from, with every stone whole again', () => {
    const g = makeGame(SPARK_AT); quiet(g); g.world.enemies = []
    const p = g.player, stones = g.world.platforms.filter((q) => q.crumble)
    p.reset(SPARK.ledgeEnd - 120, 720 - SPARK.ledgeV - p.h, 1)
    run(g, 0.2, () => { p.volt = 100; return { move: 1 } })
    stones[0].off = true; stones[0].backT = 5 // (the stone the jump would land on is down)
    let died = false
    const die = g._die.bind(g); g._die = () => { died = true; die() }
    run(g, 3, () => { p.volt = 100; return died ? {} : { move: 1, jump: p.onGround && p.x + p.w > SPARK.ledgeEnd - 4 } })
    expect(died).toBe(true)
    expect(g.phase).toBe('playing')
    expect(p.alive).toBe(true)
    expect(p.x).toBeGreaterThan(SPARK.ledge); expect(p.x).toBeLessThan(SPARK.ledgeEnd)
    expect(stones.every((q) => !q.off)).toBe(true)
  })
  it('the guardian tank: two taps open the gate; a ball that stands before it 25 s without a hit has the storm fell it', () => {
    const g = makeGame(SPARK_AT); quiet(g)
    const t = g.world.enemies.find((e) => e.guardian), p = g.player
    g.world.enemies = [t]
    expect(t.patience).toBe(25)
    const stand = (secs) => run(g, secs, () => { p.reset(t.x - 300, 678, 1); p.volt = 100; p.invuln = 1; return {} })
    stand(24)
    expect(t.alive).toBe(true)
    stand(1.5)
    expect(t.alive).toBe(false)
    expect(g.world.exitLocked).toBe(false)
    const h = makeGame(SPARK_AT); quiet(h)
    const u = h.world.enemies.find((e) => e.guardian)
    h.world.damageEnemy(u, 25, 'beam'); h.world.damageEnemy(u, 25, 'beam')
    expect(u.alive).toBe(false)
  })
})

describe('Gap Run: the dash', () => {
  const GAP_AT = at(14)
  it('four beats: a soft field, the low roof and the gap, the canyon of crystals with its fan, two fields and the bird', () => {
    const l = LEVELS[GAP_AT]
    expect(l.zaps.map((z) => !!z.soft)).toEqual([true, false, false, false])
    expect(l.dashGaps).toHaveLength(1); expect(l.crystals).toHaveLength(4); expect(l.updrafts).toHaveLength(1)
    expect(l.enemies.filter((e) => e.type === 'flutter' && e.guardian)).toHaveLength(1)
    expect(l.enemies.some((e) => e.type === 'shielded' || e.type === 'shooter')).toBe(false)
    expect(new Set(l.signs.map((s) => s.kind))).toEqual(new Set(['dash']))
    expect(l.signs.length).toBe(l.zaps.length + 1) // one before each field, one before the low roof
  })
  // bot playtest, 12 Dec 2026: with the mock at the tunnel's mouth the drone drop was lost in 6 of 7 runs (the bird held the sky
  // while the ball ran through the drop's window)
  it('a player on foot gets all three in turn: the mock after the first field, the drone drop, the airship past the gap', () => {
    const l = LEVELS[GAP_AT], drop = l.drops.find((d) => d.x === 2950)
    expect(l.taunts).toEqual([GAP.field + 210])
    // the sky is free again before a ball running flat out from the mock even reaches the drop's window
    expect(l.taunts[0] + TUNING.runSpeed * 4.4 * TAUNT_CLEAR).toBeLessThan(drop.x - DROP_AT.from)
    const g = makeGame(GAP_AT), p = g.player, seen = []
    const note = (k) => { if (!seen.includes(k)) seen.push(k) }
    const r = play(g, makeBot('novice'), 900, () => {
      g._view = { camX: p.cx - 400, camY: 100, w: 1300, h: 640, scale: 1 }
      g._sparkTaunt(); if (g.flyby) g._stepFlyby(1 / 120) // (the frame loop's calls: game.js _frame)
      if (g.flyby?.taunt) note('mock')
      if (g.world.drops.some((d) => d.x > 2000 && d.ship)) note('drop')
      if (g.world.escorts.some((s) => s.ship)) note('airship')
    })
    expect(r.won).toBe(true)
    expect(seen).toEqual(['mock', 'drop', 'airship'])
    expect(g.world.drops.some((d) => d.state === 'missed')).toBe(false)
  })
  it('the Storm Flutter sweeps over, mocking, as the ball comes through its first field — once', () => {
    const g = makeGame(GAP_AT); quiet(g); g.world.enemies = []
    const x = LEVELS[GAP_AT].taunts[0], p = g.player
    p.reset(x - 200, 678, 1); g._sparkTaunt() // (the frame loop's call: game.js _frame)
    expect(g.flyby).toBeNull()
    p.reset(x + 40, 678, 1); g._sparkTaunt()
    expect(g.flyby?.taunt).toBe(true)
    g.flyby = null
    g._sparkTaunt()
    expect(g.flyby).toBeNull()
  })
  it("the hero's own airship crosses the sky as the ball lands past the wide gap — once a session", () => {
    const ev = []
    const g = makeGame(GAP_AT, 1, undefined, { analytics: (c, w, a) => ev.push(`${c}/${w}/${a}`) }); quiet(g); g.world.enemies = []
    const s = g.world.escorts[0], p = g.player
    expect(s.x).toBeGreaterThan(GAP.gap[1])
    g._view = { camX: s.x - 500, camY: 100, w: 1200, h: 640, scale: 1 }
    p.reset(s.x - 300, 678, 1); run(g, 0.3, () => { g._view = { camX: p.cx - 500, camY: 100, w: 1200, h: 640, scale: 1 }; return {} })
    expect(s.state).toBe('wait')
    p.reset(s.x + 20, 678, 1)
    let seen = false, maxX = -Infinity
    run(g, 8, () => { g._view = { camX: p.cx - 500, camY: 100, w: 1200, h: 640, scale: 1 }; g.flyby = null; if (s.ship) { seen = true; maxX = Math.max(maxX, s.ship.x) } return {} })
    expect(seen).toBe(true)
    expect(s.state).toBe('done')
    expect(maxX).toBeGreaterThan(p.cx + 600) // all the way across
    expect(ev).toContain('hook/S02/escort')
    g.loadLevel(GAP_AT)
    expect(g.world.escorts).toHaveLength(0)
  })
})

describe('Generator Yard: the burst, and the robot', () => {
  const YARD_AT = at(15)
  it('four beats: a nest of sleepers, the bugs the airship drops and two burst doors, the robot, the gate and its armored turret', () => {
    const l = LEVELS[YARD_AT]
    expect(l.enemies.filter((e) => e.dozy)).toHaveLength(5)
    expect(l.drops.map((d) => d.kind)).toEqual(['swarm'])
    expect(l.switches.filter((s) => s.burst)).toHaveLength(2)
    expect(l.mechs).toHaveLength(1)
    expect(l.enemies.some((e) => e.type === 'shielded')).toBe(false)
    expect(l.signs.map((s) => s.kind)).toEqual(['burst', 'burst', 'burst', 'mech', 'dash', 'charge'])
    // the nest stands before anything that bites
    const awake = l.enemies.filter((e) => !e.dozy).map((e) => e.x)
    expect(Math.min(...awake, l.drops[0].x)).toBeGreaterThan(YARD.nest + 300)
  })
  it('the nest: five red bugs asleep round a capsule — they never wake, never bite, and one burst from the pedestal pops all five', () => {
    const g = makeGame(YARD_AT); quiet(g)
    const nest = g.world.enemies.filter((e) => e.dozy), p = g.player
    g.world.enemies = nest
    expect(nest.every((e) => e.type === 'swarm' && e.w >= 50)).toBe(true)
    p.reset(YARD.nest - p.w / 2, 720 - 70 - p.h, 1); p.volt = 60
    run(g, 6, () => ({}))
    expect(nest.every((e) => e.alive && !e.awake)).toBe(true)
    expect(p.volt).toBeGreaterThan(60 - 6 * 0.5 - 0.1) // nothing but the passive trickle
    run(g, 0.05, () => ({ radial: true })); run(g, 0.5)
    expect(nest.filter((e) => e.alive)).toHaveLength(0)
  })
  it('the airship drops three bugs round the ball: they follow and nibble, never below a quarter of the bar; one burst pops them', () => {
    const g = makeGame(YARD_AT); quiet(g); g.world.enemies = []
    const d = g.world.drops.find((q) => q.kind === 'swarm'), p = g.player
    const hold = () => { p.x = d.x - 300; p.y = 720 - p.h; p.vx = p.vy = 0; p.onGround = true; g._view = { camX: d.x - 700, camY: 100, w: 1300, h: 640, scale: 1 }; g.flyby = null }
    let pack = []
    for (let t = 0; t < 10 && d.state !== 'done'; t += DT) { hold(); p.volt = 100; g._step(DT) }
    expect(d.state).toBe('done')
    pack = g.world.enemies.filter((e) => e.type === 'swarm' && e.alive)
    expect(pack).toHaveLength(3)
    expect(pack.every((e) => e.hp <= 12 && e.w >= 50)).toBe(true)
    // left alone with them for half a minute: bitten down to a quarter of the bar, and from there nothing but the bar's own trickle
    p.volt = 60
    let bitten = 0, under = 0
    for (let t = 0; t < 30; t += DT) {
      hold(); const v = p.volt; g._step(DT)
      const lost = v - p.volt - TUNING.voltDecayPerSec * DT
      if (v >= NIBBLE_FLOOR) bitten += Math.max(0, lost); else under = Math.max(under, lost)
    }
    expect(p.alive).toBe(true)
    expect(bitten).toBeGreaterThan(20)
    expect(under).toBeLessThan(1e-6)
    // one burst
    p.volt = 100
    g.dbgHold.radial = true; hold(); g._step(DT); g.dbgHold.radial = false
    for (let t = 0; t < 0.6; t += DT) { hold(); g._step(DT) }
    expect(pack.filter((e) => e.alive)).toHaveLength(0)
  })
  it("the hero's airship comes in on the drop ship's tail, guns blazing — once (a second crossing over the wall-jump shaft crowded it)", () => {
    const l = LEVELS[YARD_AT]
    expect(l.escorts.map((s) => !!s.chase)).toEqual([true])
    const g = makeGame(YARD_AT); quiet(g); g.world.enemies = []
    const d = g.world.drops.find((q) => q.kind === 'swarm'), s = g.world.escorts[0], p = g.player
    let chased = false, guns = false
    for (let t = 0; t < 12 && s.state !== 'done'; t += DT) {
      p.x = d.x - 300; p.y = 720 - p.h; p.vx = p.vy = 0; p.volt = 100; p.invuln = 1
      g._view = { camX: d.x - 900, camY: 100, w: 1300, h: 640, scale: 1 }; g.flyby = null
      g._step(DT)
      if (s.ship && s.lead) { chased = true; guns = guns || s.ship.guns; expect(s.ship.x).toBeLessThan(s.lead.x) }
    }
    expect(chased).toBe(true)
    expect(guns).toBe(true)
    expect(s.state).toBe('done')
  })
  it('the shed: one burst opens both its doors (the energy tank lies inside)', () => {
    const g = makeGame(YARD_AT); quiet(g); g.world.enemies = []
    const doors = g.world.doors.filter((q) => q.id === 'loot'), p = g.player
    expect(doors).toHaveLength(2)
    p.reset(YARD.bunker - 60, 678, 1); run(g, 0.1)
    run(g, 0.05, () => ({ radial: true })); run(g, 0.5)
    expect(doors.every((q) => q.open)).toBe(true)
    run(g, 2, () => ({ move: 1 }))
    expect(g.world.tanks.find((t) => t.id === 's15').taken).toBe(true)
  })
})

describe('what the bot playtest found (12 Dec 2026)', () => {
  it("Spark's crystal plug breaks at one tap, and its hint says so: no ring, no \"hold\"", () => {
    const l = LEVELS[at(1)]
    const hint = l.tutorial.find((t) => t.skill === 'beam')
    expect(hint.tap).toBe(true)
    const g = makeGame(at(1)); quiet(g); g.world.enemies = []
    const b = g.world.breakables.find((q) => q.auto), p = g.player
    p.reset(b.x - 160, 678, 1); p.onGround = true; p.volt = 100
    g.dbgHold.beam = true; for (let i = 0; i < 6; i++) g._step(1 / 120)
    g.dbgHold.beam = false; for (let i = 0; i < 60 && b.alive; i++) g._step(1 / 120)
    expect(b.alive).toBe(false)
  })
  it("Generator Yard's gate turret is the biggest foe on its screen, and its charge mark sits over it", () => {
    const l = LEVELS[at(15)], t = l.enemies.find((e) => e.type === 'shooter' && e.guardian)
    const others = l.enemies.filter((e) => e !== t && e.x > t.x - 900)
    expect(t.w * t.h).toBeGreaterThan(Math.max(...others.map((e) => (e.w || 40) * (e.h || 40))) * 1.5)
    expect(t.y + t.h).toBe(720) // on the floor
    expect(Math.abs(l.chargeHints[0].x - (t.x + t.w / 2))).toBeLessThan(4)
  })
  it('no fallback before the Gunner takes longer than 10 s: fields, the yard door', () => {
    for (const id of [14, 15]) for (const z of LEVELS[at(id)].zaps) expect(z.fuse, `stage ${id}`).toBeLessThanOrEqual(10)
    const sw = LEVELS[at(15)].switches.find((s) => s.auto)
    expect(sw.helpAfter + sw.auto).toBeLessThanOrEqual(10)
  })
})

describe('the painted first hour (the Art Desk: sign-charge and air-escort sheets)', () => {
  const NEW = ['ui/sign-charge', 'air/jet-a', 'air/jet-b', 'air/jet-c', 'air/bolt']
  it('the charge sign, the airship\'s three jet frames and its cannon bolt are cut and indexed, each lying the way the renderer draws it', () => {
    for (const k of NEW) expect(ART_INDEX[k], k).toBeTruthy()
    expect(ART_INDEX['ui/sign-charge'].h).toBeGreaterThan(ART_INDEX['ui/sign-charge'].w) // a signpost: taller than wide
    for (const k of NEW.slice(1)) expect(ART_INDEX[k].w / ART_INDEX[k].h, k).toBeGreaterThan(2) // flames and bolt lie flat
    // the three flames are one flame: the same thickness in the sheet, so a frame change never pumps the jet
    const [a, b, c] = ['air/jet-a', 'air/jet-b', 'air/jet-c'].map((k) => ART_INDEX[k].w / ART_INDEX[k].h)
    expect(Math.max(a, b, c) / Math.min(a, b, c)).toBeLessThan(1.15)
  })
  it('each stage loads the paintings it shows, and no other stage pays for them', () => {
    const yard = stageArt(LEVELS[at(15)]), gap = stageArt(LEVELS[at(14)]), spark = stageArt(LEVELS[at(1)])
    expect(yard).toEqual(expect.arrayContaining(['ui/sign-charge', 'ui/ctl-beam', 'air/ship-fly', 'air/jet-a', 'air/jet-b', 'air/jet-c', 'air/bolt']))
    expect(gap).toEqual(expect.arrayContaining(['air/ship-fly', 'air/jet-a', 'air/jet-b', 'air/jet-c', 'air/bolt']))
    expect(gap).not.toContain('ui/sign-charge')
    for (const k of NEW) expect(spark, k).not.toContain(k)
  })
  it('the two engines never show the same jet frame, and every frame gets its turn', () => {
    const seen = new Set()
    for (let t = 0; t < 1; t += 1 / 60) { const f0 = escortJetFrame(t, 0), f1 = escortJetFrame(t, 1); expect(f0).not.toBe(f1); seen.add(f0) }
    expect([...seen].sort()).toEqual([0, 1, 2])
    expect(ESCORT_ART.jets).toHaveLength(2)
  })
  // the sleep mark over the nest's sleepers (the Art Desk's fx-snooze sheet): the bot playtest read the bugs as foes, not as asleep
  it("the nest's sleepers say they sleep: a painted mark, loaded only where something sleeps, three of them rising and fading in turn", () => {
    expect(ART_INDEX['fx/snooze-z']).toBeTruthy()
    const yard = LEVELS[at(15)]
    expect(yard.enemies.filter((e) => e.dozy)).toHaveLength(5)
    expect(stageArt(yard)).toContain('fx/snooze-z')
    for (const id of [1, 14]) expect(stageArt(LEVELS[at(id)]), `stage ${id}`).not.toContain('fx/snooze-z')
    expect(SNOOZE.n).toBe(3)
    for (let t = 0; t < 5; t += 0.05) {
      const m = [0, 1, 2].map((i) => snoozeMark(t, i))
      for (const k of m) { expect(k.a).toBeGreaterThanOrEqual(0); expect(k.a).toBeLessThanOrEqual(1); expect(k.dy).toBeLessThan(0) } // always over the head
      expect(Math.max(...m.map((k) => k.a))).toBeGreaterThan(0.5) // one of the three is always plain to see
    }
    // born small and unseen, biggest on its way out, gone at the top
    expect(snoozeMark(0, 0).a).toBe(0)
    expect(snoozeMark(2, 0).s).toBeGreaterThan(snoozeMark(0.5, 0).s)
    expect(snoozeMark(0.999 / SNOOZE.rate, 0).a).toBeLessThan(0.05)
  })
})
