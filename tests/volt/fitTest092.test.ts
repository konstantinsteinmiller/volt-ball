// @ts-nocheck — drives engine internals the JS modules do not type
// The 0.9.2 fit test follow-ups (reports/p4d-events-0.9.2, actions A–C and its analytics gaps; owner, 10 Dec 2026):
//  A. every summit: a lit doorway through the far wall at its floor, a shutter over the hatch behind the ball, the B-side door a
//     secret again, and where the stage leaves room a cable from the doorway down past the drop;
//  B. Gap Run: a storm fan (since the first-hour redesign: at the end of the canyon's low road) lifts the ball onto the bluff
//     where the crystals' road ends, the energy tank lies and the cable starts;
//  C. Spark: the power line runs in from a pylon by the spawn;
//  analytics: room / out|round|fallback, room / y1–y3 + ymark, bside / leave|quit.
import { describe, expect, it } from 'vitest'
import { LEVELS, sparkX as X } from '@/game/volt/levels.js'
import { IN_ROOMS_X, ROOM_W, SUMMIT_DOOR } from '@/game/volt/towers.js'
import { Analytics } from '@/game/volt/analytics.js'
import { railY } from '@/game/volt/rails.js'
import { GAP as G } from '@/game/volt/firstHour.js'
import { DT, makeGame } from './bossBot'

const SPARK = LEVELS.findIndex((l) => l.id === 1)
const GAP = LEVELS.findIndex((l) => l.id === 14)
const YARD = LEVELS.findIndex((l) => l.id === 15)
const TH = LEVELS.findIndex((l) => l.id === 5) // Sealed Vault: the first stage with a climb (none before the Gunner; Threshold is written whole)
const S_TH = `S${String(TH + 1).padStart(2, '0')}` // (its label in the play order)
const towered = LEVELS.map((l, i) => [i, l]).filter(([, l]) => l.towers)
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
const withLog = (g) => { const log = []; g.an = new Analytics((c, w, a) => log.push(`${c}/${w}/${a}`)); g.an.levelStart(g.prism_state.currentLevel + 1, []); return log }
const farX = (t) => t.x + IN_ROOMS_X + ROOM_W
const summitOf = (t) => t.rooms[t.rooms.length - 1]

describe("A. the summit's way out: a lit doorway, a shutter behind the ball", () => {
  it('every summit has a doorway through its far wall at floor height, SUMMIT_DOOR tall; the wall under it meets the floor', () => {
    for (const [i, l] of towered) {
      const t = l.towers[0], x = farX(t), sy = t.summitY
      const walls = l.platforms.filter((p) => p.wall && p.x === x)
      expect(walls.some((p) => p.y < sy - 1 && p.y + p.h > sy - SUMMIT_DOOR + 1), `stage ${i + 1}: nothing in the doorway`).toBe(false)
      expect(walls.some((p) => p.y === sy), `stage ${i + 1}: the wall under the sill`).toBe(true)
      expect(walls.some((p) => p.y + p.h === sy - SUMMIT_DOOR), `stage ${i + 1}: the wall over the lintel`).toBe(true)
      expect(l.doors.some((d) => d.id === t.shutter && d.shutter === t.id), `stage ${i + 1}: the shutter`).toBe(true)
    }
  })
  it('holding right — no jump, no other press — walks out of every summit, from anywhere on its floor', () => {
    for (const [i, l] of towered) {
      const t = l.towers[0]
      for (const u of [40, 200, 330, 470]) {
        const g = makeGame(i); quiet(g); g.world.enemies = []
        g.player.reset(t.x + IN_ROOMS_X + u, t.summitY - 60, 1)
        let out = false
        run(g, 8, (gg) => { gg.player.volt = 100; if (gg.player.x > farX(t) + 40) out = true; return out ? {} : { move: 1 } })
        expect(out, `stage ${i + 1}, from u ${u}`).toBe(true)
        expect(g.player.alive, `stage ${i + 1}, from u ${u}`).toBe(true)
      }
    }
  })
  // (Generator Yard's fan climb, where these were first played, left with the first-hour redesign: Threshold's climb is the first)
  it('the shutter shuts behind a ball that stands in the summit, and opens for a ball back below it', () => {
    const l = LEVELS[TH], t = l.towers[0], g = makeGame(TH); quiet(g); g.world.enemies = []
    const d = g.world.doors.find((q) => q.id === t.shutter)
    expect(d.open).toBe(true)
    g.player.reset(t.x + IN_ROOMS_X + 200, t.summitY - 60, 1)
    run(g, 0.2)
    expect(d.open).toBe(false)
    g.player.reset(t.x + 60, t.floorY - 60, 1) // (a life respawned at the tower's door)
    run(g, 0.2)
    expect(d.open).toBe(true)
  })
  it('room / out: walking out of the doorway is reported, with no fallback', () => {
    const l = LEVELS[TH], t = l.towers[0], g = makeGame(TH); quiet(g); g.world.enemies = []
    const log = withLog(g)
    g.player.reset(t.x + IN_ROOMS_X + 200, t.summitY - 60, 1)
    let out = false
    run(g, 8, (gg) => { gg.player.volt = 100; if (gg.player.x > farX(t) + 40) out = true; return out ? {} : { move: 1 } })
    run(g, 0.2)
    expect(out).toBe(true)
    expect(log).toContain(`room/${S_TH}/out`)
    expect(log).not.toContain(`room/${S_TH}/fallback`)
  })
  it('room / fallback: a ball that stood in the summit and drops back down the hatch is reported (once)', () => {
    const l = LEVELS[TH], t = l.towers[0], g = makeGame(TH); quiet(g); g.world.enemies = []
    const log = withLog(g)
    const d = g.world.doors.find((q) => q.id === t.shutter)
    g.player.reset(t.x + IN_ROOMS_X + 200, t.summitY - 60, 1)
    run(g, 0.2)
    g.player.reset(d.x + 40, d.y + 60, 1) // (through it, as if the shutter had failed)
    run(g, 0.1)
    g.player.reset(t.x + IN_ROOMS_X + 200, t.summitY - 60, 1); run(g, 0.2)
    g.player.reset(d.x + 40, d.y + 60, 1)
    run(g, 0.1)
    expect(log.filter((e) => e === `room/${S_TH}/fallback`)).toHaveLength(1)
  })
  it("the B-side door is dark until the ball comes near it", () => {
    const t = LEVELS[TH].towers[0], g = makeGame(TH); quiet(g); g.world.enemies = []
    const wp = g.world.warps.find((q) => q.tower === t.id)
    expect(wp.secret).toBe(true)
    g.player.reset(t.x + IN_ROOMS_X + 300, t.summitY - 60, 1)
    run(g, 0.2)
    expect(wp.lit).toBeFalsy()
    g.player.reset(wp.x, wp.y - 60, 1)
    run(g, 0.1)
    expect(wp.lit).toBeTruthy()
  })
  it('the ride down: where the stage leaves room, a cable from the sill; walking out of the doorway rides it and lands on plain floor', () => {
    const rides = towered.filter(([, l]) => l.towers[0].ride)
    expect(rides.map(([i]) => LEVELS[i].id).length).toBeGreaterThanOrEqual(2) // (Threshold's tower had the third)
    for (const [i, l] of rides) {
      const t = l.towers[0], g = makeGame(i); quiet(g); g.world.enemies = []
      const r = g.world.rails.find((q) => q.summit === t.id)
      expect(r.x0).toBe(farX(t) + 40)
      g.player.reset(farX(t) - 120, t.summitY - 60, 1)
      let rode = false, landed = null
      run(g, 10, (gg) => {
        const p = gg.player; p.volt = 100
        if (p.grind) rode = true
        if (rode && !p.grind && p.onGround && landed == null) landed = { x: p.cx, y: p.y + p.h }
        return landed ? {} : { move: 1 }
      })
      expect(rode, `stage ${i + 1}: caught by the cable`).toBe(true)
      expect(landed, `stage ${i + 1}: down`).toBeTruthy()
      expect(Math.abs(landed.y - t.floorY), `stage ${i + 1}: at the tower's ground level`).toBeLessThanOrEqual(160)
      expect(g.player.alive, `stage ${i + 1}`).toBe(true)
    }
  })
})

describe("B. Gap Run: a storm fan at the end of the canyon's low road", () => {
  const F = 720, bluffTop = F - G.bluffV
  it('stands against the bluff, from the canyon floor to above its top', () => {
    const l = LEVELS[GAP], fan = l.updrafts[0]
    expect(l.updrafts).toHaveLength(1)
    expect(fan.x + fan.w).toBe(G.canyon[1])
    expect(fan.y + fan.h).toBe(F + 130) // the canyon's floor
    expect(fan.y).toBeLessThan(bluffTop); expect(fan.y).toBeGreaterThan(bluffTop - 40) // (just over the lip: the ball hops onto the bluff, it does not sail over the tank)
    expect(fan.max).toBeLessThan(500)
    expect(l.platforms.some((p) => p.x === G.canyon[1] && p.y === bluffTop && p.w === G.bluff)).toBe(true)
  })
  it('holding right — no jump, no dash — the fan lifts a ball off the low road onto the bluff, over the energy tank and down the cable, set down before the next field', () => {
    const g = makeGame(GAP); quiet(g); g.world.enemies = g.world.enemies.filter((e) => e.type === 'flutter')
    const tank = g.world.tanks.find((t) => t.id === 's14'), next = g.world.zaps.find((z) => z.x > G.canyon[1])
    g.player.reset(G.canyon[1] - 400, F + 130 - 42, 1)
    let onBluff = false, rode = false, landed = null
    run(g, 9, (gg) => {
      const p = gg.player; p.volt = 100
      if (p.onGround && Math.abs(p.y + p.h - bluffTop) < 2) onBluff = true
      if (p.grind) rode = true
      if (rode && !p.grind && p.onGround && landed == null) landed = p.x + p.w
      return landed ? {} : { move: 1 }
    })
    expect(onBluff).toBe(true)
    expect(tank.taken).toBe(true)
    expect(rode).toBe(true)
    expect(landed).toBeLessThan(next.x - 60)
    expect(g.player.alive).toBe(true)
  })
  it("the crystals' road ends on the same bluff: a jump at the edge, a second at the first crystal and one off each crystal after it carry the ball across without touching the canyon floor", () => {
    const g = makeGame(GAP); quiet(g); g.world.enemies = g.world.enemies.filter((e) => e.type === 'flutter')
    const p = g.player
    p.reset(G.canyon[0] - 200, F - 42, 1)
    let low = false, onBluff = false, used = 0, air = false
    for (let t = 0; t < 8 && !onBluff; t += DT) {
      p.volt = 100
      g.uiMove = 1
      // a jump at the edge, the second jump at the first crystal, and a jump each time a crystal gives it back
      if (p.onGround && p.x + p.w >= G.canyon[0] - 6 && p.x < G.canyon[0]) g._jumpInput()
      else if (!p.onGround && !air && p.cx >= G.crystals[0][0] - 10) { g._jumpInput(); air = true }
      g._step(DT)
      const n = g.world.crystals.filter((c) => c.t > 0).length
      if (n > used) { used = n; g._jumpInput() }
      if (p.y + p.h > F + 60) low = true
      onBluff = p.onGround && Math.abs(p.y + p.h - bluffTop) < 2
    }
    expect(used, 'crystals touched').toBeGreaterThanOrEqual(3)
    expect(low, 'fell to the low road').toBe(false)
    expect(onBluff).toBe(true)
  })
})

// (owner, 12 Dec 2026: most players walked below the cable that ran in from a pylon by the spawn. The spawn stands on a cliff
// now and the first cable leaves its lip — firstHour.test.ts walks it; the cable over the run-in begins at a pylon before the
// first slab. The numbers here are Spark's own; `X` adds the first ride's lead)
describe('C. Spark: a cable at the spawn, and the power line over the slabs', () => {
  it('a cable starts within a walk of the spawn; the one over the slabs is out of a plain jump from the floor, the slabs reach it', () => {
    const l = LEVELS[SPARK], first = l.rails.find((q) => q.walkOn), r = l.rails[0]
    expect(first.x0).toBeLessThan(l.spawn.x + 250) // (a short walk: under a second)
    expect(r.x0).toBe(X(480)); expect(r.walkOn).toBeFalsy()
    for (let x = r.x0; x < X(560); x += 20) expect(720 - 149 - railY(r, x), `x ${x}`).toBeGreaterThan(20) // (feet at a jump's top, under it)
    expect(612 - 149).toBeLessThan(railY(r, X(640))) // (a jump off the first slab goes up through it, and is caught coming down)
  })
  it('a jump off the first slab is caught by it on the way down, and it carries the ball on past the walker', () => {
    const g = makeGame(SPARK); quiet(g); g.world.enemies = []
    g.player.reset(X(600), 612 - 42, 1)
    let rode = false
    run(g, 0.6, (gg, t) => ({ move: 1, jump: t < 0.05 }))
    run(g, 2.4, (gg) => { if (gg.player.grind) rode = true; return { move: 1 } })
    expect(rode).toBe(true)
    expect(g.player.cx).toBeGreaterThan(X(1400))
  })
})

describe('analytics gaps (0.9.2 report)', () => {
  it("the stages' beats: room / S02 / y1–y3 once each, each with its seconds (and on Spark and Generator Yard too)", () => {
    const g = makeGame(GAP); quiet(g); g.world.enemies = []
    const log = withLog(g)
    for (const m of g.world.level.marks) { g.player.reset(m.x + 5, 720 - 42, 1); run(g, 0.05); run(g, 0.05) }
    expect(log.filter((e) => e.startsWith('room/S02/y'))).toEqual(['room/S02/y1', 'room/S02/y2', 'room/S02/y3'])
    expect(log.filter((e) => e.startsWith('ymark/'))).toEqual(['ymark/y1/s0', 'ymark/y2/s0', 'ymark/y3/s0'])
    for (const i of [SPARK, GAP, YARD]) expect(LEVELS[i].marks.map((m) => m.id), LEVELS[i].name).toEqual(['y1', 'y2', 'y3'])
  })
  it('bside / leave and bside / quit while the hero is in a B-side room; not outside one', () => {
    const log = []
    const an = new Analytics((c, w, a) => log.push(`${c}/${w}/${a}`))
    an.levelStart(4, [])
    an.leave(0.5)
    expect(log).not.toContain('bside/S04/leave')
    an.bside('enter')
    an.leave(0.5); an.quit(0.5, 'playing')
    expect(log).toContain('bside/S04/leave')
    expect(log).toContain('bside/S04/quit')
  })
  it('every new label keeps to two digit runs', () => {
    for (const e of ['room/S04/out', 'room/S04/round', 'room/S04/fallback', 'room/S02/y3', 'ymark/y3/s480', 'bside/S04/leave', 'bside/S04/quit']) expect((e.match(/\d+/g) || []).length).toBeLessThanOrEqual(2)
  })
})
