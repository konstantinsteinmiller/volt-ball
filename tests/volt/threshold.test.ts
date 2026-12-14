// @ts-nocheck
// Stage 4, THRESHOLD, rebuilt on the four beats (secondAct.js): gold bars that hold the ball only at 50 % Volt or more.
//   introduction   the bridge holds a charged ball; two crystals cost a full charge each and take it under the line; a safe pit
//                  whose capsules lift it back over
//   development    the bridge with company, then gold stairs to a loft with the tank
//   twist          high Volt is what stops you: a surge wall, a gold floor whose way on is down (both have a fuse: nobody is stuck)
//   conclusion     the canyon of gold stones (a real pit) under the guardian, and the gate
// Every beat is driven on the real engine step; the stage bot then plays it whole, as a player and as a novice.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { TH } from '@/game/volt/secondAct.js'
import { makeGame } from './bossBot'
import { makeBot, play } from './stageBot'

const DT = 1 / 120
const F = 720
const idx = LEVELS.findIndex((l) => l.id === 4)
/** Drive `g` with `policy(p, st, g)` → { move, jump, beam } until `done(p, g)` or `maxT`. */
const drive = (g, policy, done, maxT = 8) => {
  const st = { t: 0, prev: false }
  for (; st.t < maxT; st.t += DT) {
    const c = policy(g.player, st, g) || {}
    g.uiMove = c.move || 0
    g.dbgHold.beam = !!c.beam
    if (c.jump && !st.prev) g._jumpInput()
    st.prev = !!c.jump
    g._step(DT)
    if (g.phase !== 'playing') break
    if (done(g.player, g)) return { ok: true, t: st.t }
  }
  return { ok: false, x: Math.round(g.player.x), y: Math.round(g.player.y), volt: Math.round(g.player.volt) }
}
const stage = (volt = 100, foes = false) => {
  const g = makeGame(idx); g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.()
  if (!foes) g.world.enemies = []
  g.player.volt = volt
  return g
}
const at = (g, x, feet, volt) => { const p = g.player; p.reset(x, feet - p.h, 1); p.vx = p.vy = 0; if (volt != null) p.volt = volt }
const feet = (p) => p.y + p.h
/** Hold Volt where a beat needs it (the passive drain would otherwise decide the test). */
const hold = (v) => (p) => { p.volt = v }
/** The solid ground under (x) at the ball's feet, as the engine has it now. */
const groundAhead = (g, x) => g.world.platforms.some((s) => !s.wall && !s.off && !(s.minVolt && g.player.volt < s.minVolt) && x >= s.x && x <= s.x + s.w && Math.abs(s.y - feet(g.player)) < 8)

describe('stage 4 Threshold (four beats)', () => {
  it('is written whole: no cut-in passages, no tower, no B-side; the 50 % line, not gentle, Bolt\'s cage, three beacons', () => {
    const l = LEVELS[idx]
    expect(l.name).toBe('Threshold')
    expect(l.gentle).toBe(false)
    expect(l.noOvercharge).toBe(true) // (OVERPOWERED is Sealed Vault's)
    expect(l.passages || []).toHaveLength(0)
    expect(l.towers || []).toHaveLength(0)
    expect((l.warps || []).length).toBe(0)
    expect(l.breakables.some((b) => b.cage)).toBe(true)
    expect(l.grids).toHaveLength(3)
    expect(l.marks.map((m) => m.id)).toEqual(['y1', 'y2', 'y3'])
    const g = stage()
    expect(g.world.thresholdLine).toBe(50)
  })

  it('INTRO: the gold bridge holds at full Volt', () => {
    const g = stage(100)
    const r = drive(g, () => ({ move: 1 }), (p) => p.x > TH.bridge1[0] + TH.bridge1[1] + 20 && p.onGround && feet(p) <= F + 1, 5)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })

  it('INTRO: under the line the bridge is gone, and its pit is a hop out, never a death', () => {
    const g = stage(40)
    let died = false; const die = g._die.bind(g); g._die = () => { died = true; die() }
    const fell = drive(g, (p) => { p.volt = 40; return { move: 1 } }, (p) => p.onGround && feet(p) > F + 100, 5)
    expect(fell.ok).toBe(true)
    const out = drive(g, (p) => { p.volt = 40; return { move: 1, jump: p.onGround && p.vx < 30 } }, (p) => p.x > TH.bridge1[0] + TH.bridge1[1] + 20 && feet(p) <= F + 1, 6)
    expect(out.ok, JSON.stringify(out)).toBe(true)
    expect(died).toBe(false)
  })

  it('INTRO: the two crystals take a full charge each, and the ball comes out under the line', () => {
    const g = stage(100); at(g, TH.plugs[0] - 220, F, 100)
    const plugs = () => g.world.breakables.filter((b) => b.alive && b.x >= TH.plugs[0] - 10 && b.x <= TH.plugs[1] + 60)
    expect(plugs().length).toBe(2)
    const r = drive(g, (p, st) => {
      const front = plugs()[0]
      const near = front && front.x - (p.x + p.w) < 200
      return { move: near ? 0 : 1, beam: near && st.t % 3 < 2.75 }
    }, () => plugs().length === 0, 14)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(g.player.volt).toBeLessThan(50)
  })

  it('INTRO: at 30 % the ball drops into the safe pit, its capsules lift it past 50, and the gap at the far end is the way out', () => {
    const g = stage(30); at(g, TH.pit2[0] - 80, F, 30)
    const r = drive(g, (p) => ({ move: 1, jump: p.onGround && feet(p) > F + 60 && p.x > TH.bridge2[0] + TH.bridge2[1] - 20 }), (p) => p.x > TH.pit2[0] + TH.pit2[1] + 40 && feet(p) <= F + 1, 8)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(g.player.volt).toBeGreaterThanOrEqual(50)
    // ...and the bridge is back over the pit
    const bridge = g.world.platforms.find((q) => q.minVolt && q.x === TH.bridge2[0])
    expect(bridge.off).toBeFalsy()
  })

  it('DEVELOPMENT: gold stairs, each a single jump over the last, up to the loft and its tank', () => {
    const l = LEVELS[idx]
    const steps = TH.stairs.map((x) => l.platforms.find((q) => q.minVolt && q.x === x))
    expect(steps.every(Boolean)).toBe(true)
    let prev = F
    for (const s of steps) { expect(prev - s.y).toBeLessThanOrEqual(130); expect(prev - s.y).toBeGreaterThan(0); prev = s.y }
    const loft = l.platforms.find((q) => !q.minVolt && q.x === TH.loft[0])
    expect(prev - loft.y).toBeLessThanOrEqual(130)
    expect(l.tanks.some((t) => t.x >= loft.x && t.x <= loft.x + loft.w && t.y < loft.y)).toBe(true)
    // a charged ball climbs them
    const g = stage(100); at(g, TH.stairs[0] - 120, F, 100)
    const r = drive(g, (p) => { p.volt = 100; return { move: 1, jump: p.onGround } }, (p) => p.onGround && Math.abs(feet(p) - loft.y) < 3, 8)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })

  it('TWIST: the surge wall stops a charged ball, even jumping; under the line it is gone', () => {
    const g = stage(100); at(g, TH.surge - 200, F, 100)
    drive(g, (p) => { p.volt = 95; return { move: 1, jump: p.onGround || p.vy > 0 } }, () => false, 3)
    expect(g.player.x + g.player.w).toBeLessThanOrEqual(TH.surge + 1)
    const g2 = stage(40); at(g2, TH.surge - 200, F, 40)
    const r = drive(g2, (p) => { p.volt = 40; return { move: 1 } }, (p) => p.x > TH.surge + 60, 3)
    expect(r.ok).toBe(true)
  })

  it('TWIST: a charged ball that only waits at the surge wall has its fuse blow (nobody is stuck)', () => {
    const g = stage(100); at(g, TH.surge - 120, F, 100)
    const wall = g.world.platforms.find((q) => q.minVolt && q.x === TH.surge)
    drive(g, (p) => { p.volt = 95; return { move: 1 } }, () => wall.blown, 9)
    expect(wall.blown).toBeFalsy()
    const r = drive(g, (p) => { p.volt = 95; return { move: 1 } }, (p) => p.x > TH.surge + 60, 4)
    expect(wall.blown).toBe(true)
    expect(r.ok).toBe(true)
  })

  it('TWIST: the deck is a dead end for a charged ball; spent under the line, its gold floor drops it into the tunnel', () => {
    const deckTop = F - TH.deckV
    const g = stage(100); at(g, TH.deadEnd - 80, deckTop, 100)
    drive(g, hold(95), () => false, 1)
    expect(g.player.onGround).toBe(true)
    expect(Math.abs(feet(g.player) - deckTop)).toBeLessThan(3)
    const r = drive(g, hold(40), (p) => p.onGround && feet(p) > F - 2, 3)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })

  it('TWIST: a charged ball that stands on the gold floor has it blow under it', () => {
    const g = stage(100); at(g, TH.deadEnd - 80, F - TH.deckV, 100)
    const r = drive(g, hold(95), (p) => p.onGround && feet(p) > F - 2, 16)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(r.t).toBeGreaterThan(10)
  })

  it('TWIST: at the cliff a ball on foot gets the spring net, on a stage that is not gentle', () => {
    const g = stage(30); at(g, TH.cliff - 100, F, 30) // (under the line: the gold steps are not there)
    const r = drive(g, (p) => { p.volt = 30; return { move: 1, jump: p.onGround && p.cx > TH.cliff - 60 } }, (p) => p.onGround && feet(p) <= F - TH.cliffV + 1 && p.x > TH.cliff, 14)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(g.world.nets.some((n) => n.pad)).toBe(true)
  })

  it('CONCLUSION: the gold stones carry a charged ball over the canyon; a jump from any lip lands on the next', () => {
    const g = stage(100); at(g, TH.cliff + 60, F - TH.cliffV, 100)
    let died = false; const die = g._die.bind(g); g._die = () => { died = true; die() }
    const r = drive(g, (p) => { p.volt = 90; return { move: 1, jump: p.onGround && !groundAhead(g, p.x + p.w + 14) } }, (p) => p.x > TH.canyon[1] + 40 && p.onGround, 6)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(died).toBe(false)
  })

  it('CONCLUSION: under the line the stones are gone and the canyon is a real death', () => {
    const g = stage(30); at(g, TH.canyon[0] - 40, F - TH.cliffV, 30)
    let died = false; const die = g._die.bind(g); g._die = () => { died = true; die() }
    drive(g, (p) => { p.volt = 30; return { move: 1 } }, () => died, 4)
    expect(died).toBe(true)
  })

  it('a respawn comes back above the line (the gold it fell from is there to stand on)', () => {
    const g = stage(100); at(g, TH.cliff + 100, F - TH.cliffV, 100)
    drive(g, hold(90), () => false, 0.5)
    g._die()
    expect(g.player.volt).toBeGreaterThanOrEqual(60)
  })

  it('a checkpoint is never taken on a gold bar', () => {
    const g = stage(100); at(g, TH.stones[1] + 60, F - TH.cliffV, 100)
    drive(g, hold(90), () => false, 0.5)
    expect(g.player.onGround).toBe(true)
    expect(g.cp == null || g.cp.x < TH.stones[1] - 20 || g.cp.x > TH.stones[1] + TH.stoneW + 20).toBe(true)
  })

  it('the stage bot clears it whole, as a player and as a novice (no dash, no double jump): no wait past a fuse', () => {
    for (const skill of ['player', 'novice']) {
      const g = makeGame(idx, 1); g.tut?.retire?.(); g.tips?.retire?.()
      const r = play(g, makeBot(skill), 150)
      expect(r.won, `${skill}: ${JSON.stringify(r)}`).toBe(true)
      expect(r.deaths, skill).toBeLessThanOrEqual(1)
      expect(Math.max(0, ...r.stalls.map((s) => s.s)), skill).toBeLessThan(14)
    }
  })
})
