// @ts-nocheck — drives engine internals
// The 0.7.5 mobile fit test's follow-ups (reports/p4d-events-0.7.5) and roadmap #12 (owner, 4 Dec 2026).
import { describe, expect, it } from 'vitest'
import { LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js'
import { Analytics } from '@/game/volt/analytics.js'
import { TUNING } from '@/game/volt/tuning.js'
import { ZAP_W } from '@/game/volt/mechPassages.js'
import { NET_AFTER } from '@/game/volt/game.js'
import { CRITTER_PATH, HOOK } from '@/game/volt/hooks.js'
import { SPARK } from '@/game/volt/firstHour.js'
import { DT, makeGame } from './bossBot'

describe('checkpoints and the charged field', () => {
  it('no two beacons on the same floor stand within 600 units of each other ("too many checkpoints back to back")', () => {
    for (const l of LEVELS) {
      const g = [...(l.grids || [])].sort((a, b) => a.x - b.x)
      for (let k = 1; k < g.length; k++) {
        if (Math.abs(g[k].y - g[k - 1].y) > 200) continue // (a tower's floors are another climb)
        expect(g[k].x - g[k - 1].x, `${l.name}: ${g[k - 1].x} → ${g[k].x}`).toBeGreaterThanOrEqual(600)
      }
    }
  })
  // (0.8.6: 20 % less again, owner 5 Dec 2026 — ZAP_W)
  it('the charged field is 70 across: one dash crosses it with room to spare', () => {
    const zaps = LEVELS.flatMap((l) => l.zaps || [])
    expect(zaps.length).toBeGreaterThan(0)
    expect(ZAP_W).toBe(70)
    for (const z of zaps) {
      expect(z.w).toBe(ZAP_W)
      expect(TUNING.dashSpeed * TUNING.dashTime).toBeGreaterThan(z.w + 60)
    }
  })
})

describe('the wall-jump safety net', () => {
  const atFoot = (i, x, y) => {
    const g = makeGame(i); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []
    g.player.reset(x, y - g.player.h, 1); g.player.onGround = true
    return g
  }
  // (Spark's nets stand at its two double-jump walls since the first-hour redesign: the ledge's foot and the valley's far wall)
  it("Spark: 5 s at the foot of the double-jump ledge without topping it (8 s until the 0.10.3 report), and a spring rises that carries the ball onto it", () => {
    const n0 = LEVELS[0].nets[0]
    expect(n0.after).toBe(5)
    const g = atFoot(0, SPARK.ledge - 90, 720), p = g.player
    for (let t = 0; t < n0.after - 1; t += DT) { p.volt = 100; g._step(DT) }
    expect(g.world.nets[0].pad).toBeNull()
    for (let t = 0; t < 1.5; t += DT) { p.volt = 100; g._step(DT) }
    const pad = g.world.nets[0].pad
    expect(pad?.spring).toBeGreaterThan(0)
    // walk onto it, ride it up, and steer onto the ledge: no jump pressed at all
    let top = false
    for (let t = 0; t < 4 && !top; t += DT) {
      g.uiMove = p.y + p.h < 720 - SPARK.ledgeV + 4 ? 1 : (pad.x + pad.w / 2 - p.cx > 4 ? 1 : pad.x + pad.w / 2 - p.cx < -4 ? -1 : 0)
      p.volt = 100; g._step(DT)
      top = p.onGround && p.y + p.h <= 720 - SPARK.ledgeV + 2 && p.x > SPARK.ledge
    }
    expect(top).toBe(true)
  })
  it("Spark: the valley's far wall has one too, for a ball that fell off the cables and only ever jumps once", () => {
    const n1 = LEVELS[0].nets[1], floor = n1.y
    const g = atFoot(0, SPARK.far - 80, floor), p = g.player
    for (let t = 0; t < n1.after + 1.5; t += DT) { p.volt = 100; g._step(DT) }
    const pad = g.world.nets[1].pad
    expect(pad).toBeTruthy()
    let top = false
    for (let t = 0; t < 4 && !top; t += DT) {
      g.uiMove = p.y + p.h < n1.top + 4 ? 1 : (pad.x + pad.w / 2 - p.cx > 4 ? 1 : pad.x + pad.w / 2 - p.cx < -4 ? -1 : 0)
      p.volt = 100; g._step(DT)
      top = p.onGround && p.y + p.h <= n1.top + 2 && p.x > SPARK.far
    }
    expect(top).toBe(true)
  })
  it('a player who tops the ledge never gets one', () => {
    const g = atFoot(0, SPARK.ledge - 90, 720), n = g.world.nets[0]
    g.player.reset(SPARK.ledge + 60, 720 - SPARK.ledgeV - g.player.h, 1)
    g._step(DT)
    expect(n.done).toBe(true)
    expect(n.pad).toBeNull()
  })
  it('every tower chimney has one; a stage that is not gentle has none that rise', () => {
    // (Generator Yard's climb opens with a fan shaft since 0.9.1 — no wall to kick, so no net; every chimney still has its net)
    for (const l of LEVELS.filter((q) => q.towers?.some((t) => t.rooms.some((r) => r.key === 'chimney'))))
      expect(l.nets?.length, l.name).toBeGreaterThan(0)
    // (a net marked `always` rises on any stage: Threshold's cliff, secondAct.js — tests/volt/threshold.test.ts)
    const hard = LEVELS.findIndex((l) => !l.gentle && l.nets?.some((n) => !n.always))
    if (hard >= 0) {
      const k = LEVELS[hard].nets.findIndex((n) => !n.always), n0 = LEVELS[hard].nets[k], g = atFoot(hard, n0.x + 20, n0.y)
      for (let t = 0; t < NET_AFTER + 2; t += DT) { g.player.volt = 100; g._step(DT) }
      expect(g.world.nets[k].pad).toBeNull()
    }
  })
})

describe('analytics fixes before the next fit test', () => {
  const spy = () => { const ev = []; return { ev, an: new Analytics((c, w, a) => ev.push(`${c}/${w}/${a}`)) } }
  it('a B-side room sends bside events and no progress, idle, stuck or death_at from inside it', () => {
    const { ev, an } = spy()
    an.levelStart(3, [])
    an.play(1, true, 0.4, true)
    an.bside('enter')
    for (let i = 0; i < 400; i++) an.play(0.1, true, 1, false)
    an.death('trap', 1)
    an.bside('out')
    expect(ev).toContain('bside/S03/enter')
    expect(ev).toContain('bside/S03/out')
    expect(ev.filter((e) => /^(prog|idle|stuck|death_at)\//.test(e) && /p100|p90|p80/.test(e))).toEqual([])
  })
  it('wall jumps: the first, and five in a row; the net; the fps with a hurdle', () => {
    const { ev, an } = spy()
    an.levelStart(1, [])
    let t = 0
    for (let i = 0; i < 60; i++) an.drew((t += 50)) // 20 fps
    for (let k = 1; k <= 6; k++) an.wallJump(k)
    an.stuckWall(0.6)
    for (let i = 0; i < 320; i++) an.play(0.1, true, 0.6, true)
    expect(ev.filter((e) => e.startsWith('wj/'))).toEqual(['wj/S01/first', 'wj/S01/chain5'])
    expect(ev).toContain('stuckwall/S01/p60')
    expect(ev).toContain('stuck/S01/p60')
    expect(ev).toContain('stuck_fps/f20/S01')
    expect(ev).toContain('fps_on/S01/f20')
  })
  it('every label keeps to two runs of digits (the SDK drops the rest)', () => {
    const { ev, an } = spy()
    an.levelStart(12, [])
    for (let i = 0; i < 60; i++) an.drew(i * 33)
    an.bside('enter'); an.bside('won'); an.wallJump(5); an.stuckWall(0.5); an.hook('seen'); an.hook('shot'); an.leave(0.5)
    for (let i = 0; i < 300; i++) an.play(0.1, true, 0.5, true)
    for (const e of ev) expect((e.match(/\d+/g) || []).length, e).toBeLessThanOrEqual(2)
  })
  it('session / first is sent: yes without a save, no with one', () => {
    const ev = []
    makeGame(0, 1, undefined, { analytics: (c, w, a) => ev.push(`${c}/${w}/${a}`) })
    makeGame(0, 1, undefined, { analytics: (c, w, a) => ev.push(`${c}/${w}/${a}`), load: () => ({ unlockedCount: 3 }) })
    expect(ev.filter((e) => e.startsWith('session/first'))).toEqual(['session/first/yes', 'session/first/no'])
  })
})

describe('Spark\'s attention hooks (hooks.js)', () => {
  const spark = (ev = []) => {
    const g = makeGame(0, 1, undefined, { analytics: (c, w, a) => ev.push(`${c}/${w}/${a}`) })
    g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []
    g._view = { camX: SO - 900, camY: 100, w: 1000, h: 640, scale: 1 }
    g.flyby = null // (the stage's own fly-by: the ship waits until the sky is clear of it)
    return g
  }
  it('the airship crosses as the ball leaves the opening, drops a drone that settles on the run-in; one shot showers capsules', () => {
    const ev = [], g = spark(ev), p = g.player
    p.reset(HOOK.shipAt + 10, 678, 1); p.onGround = true
    g._step(DT)
    expect(g.world.hook.state).toBe('cross')
    expect(ev).toContain('hook/S01/seen')
    let drone = null
    for (let t = 0; t < 6 && !drone; t += DT) { p.x = HOOK.shipAt; p.volt = 100; g._step(DT); drone = g.world.hook.drone }
    expect(drone?.carrier).toBe(true)
    for (let t = 0; t < 4; t += DT) { p.x = HOOK.shipAt; g._step(DT) }
    expect(drone.y + drone.h).toBeGreaterThan(600) // down at the ball's height: a plain shot reaches it (below)
    expect(drone.y + drone.h + 34).toBeLessThanOrEqual(720) // ...and the capsule it carries never dips into the floor
    const before = g.world.capsules.length
    // one real tap of the shot from the floor, facing it
    p.reset(drone.x - 220, 678, 1); p.onGround = true; p.facing = 1; p.volt = 100
    g.setTouchHold('beam', true); for (let t = 0; t < 0.05; t += DT) g._step(DT); g.setTouchHold('beam', false)
    for (let t = 0; t < 0.6; t += DT) { p.x = drone.x - 220; g._step(DT) }
    expect(drone.alive).toBe(false)
    expect(g.world.capsules.length - before).toBeGreaterThanOrEqual(HOOK.shower + 1)
    expect(ev).toContain('hook/S01/shot')
    // once a session: the next load of Spark has no ship
    g.loadLevel(0)
    expect(g.world.hook).toBeNull()
  })
  it('the critter hops ahead of the ball all the way and is caught at the chimney top', () => {
    const ev = [], g = spark(ev), p = g.player, c = g.world.critter
    expect(c.x).toBe(CRITTER_PATH[0].x)
    for (const q of CRITTER_PATH.slice(0, -1)) { // the ball walks up to each place: it hops on, always ahead
      p.reset(q.x - 60, q.y - p.h, 1); p.onGround = true
      for (let t = 0; t < 1; t += DT) { p.x = q.x - 60; p.y = q.y - p.h; p.volt = 100; g._step(DT) }
      expect(c.x, `from ${q.x}`).toBeGreaterThan(q.x)
    }
    expect(c.i).toBe(CRITTER_PATH.length - 1)
    const top = CRITTER_PATH.at(-1)
    p.reset(top.x - p.w / 2, top.y - p.h, 1); p.onGround = true
    for (let t = 0; t < 0.2; t += DT) g._step(DT)
    expect(c.caught).toBe(true)
    expect(ev).toContain('hook/S01/critter')
  })
})

describe('the airship never shares the sky', () => {
  it('waits while the stage\'s own fly-by is up', () => {
    const g = makeGame(0); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []
    g._view = { camX: SO - 900, camY: 100, w: 1000, h: 640, scale: 1 }
    g.flyby = g.flyby || { t: 0, dur: 4 }
    g.player.reset(HOOK.shipAt + 10, 678, 1)
    g.flyby.t = -100 // (still waiting out its delay)
    g._step(DT)
    expect(g.world.hook.state).toBe('wait')
  })
})
