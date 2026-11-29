// @ts-nocheck
// Stage 4, THRESHOLD: platforms exist only at or above 50 % Volt. Every beat is
// driven on the real engine step (capsules, breakables, collisions), so the
// economy that makes the gimmick work is tested together with the geometry.
import { describe, expect, it } from 'vitest'
import { makeFlatGame } from './bossBot'

const DT = 1 / 120
/** Drive `g` with `policy(p, st)` → { move, jump } until `done(p, g)` or `maxT`. */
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
const stage = (volt = 100) => {
  const g = makeFlatGame(3)
  g.world.enemies = []
  g.player.volt = volt
  return g
}
const at = (g, x, y, volt) => { g.player.x = x; g.player.y = y; g.player.vx = g.player.vy = 0; if (volt != null) g.player.volt = volt }

describe('stage 4 Threshold', () => {
  it('is stage 4 and marks the 50 % line', () => {
    const g = stage()
    expect(g.world.level.name).toBe('Threshold')
    expect(g.world.thresholdLine).toBe(50)
  })
  it('TEACH: bridge 1 holds at full Volt', () => {
    const g = stage(100)
    const r = drive(g, () => ({ move: 1 }), (p) => p.x > 1000 && p.onGround && p.y + p.h <= 761, 4)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  it('TEACH: below 50 the bridge is gone, the pit is safe and escapable', () => {
    const g = stage(40)
    let fell = false
    const r = drive(g, (p) => { if (p.y > 800) fell = true; return { move: 1, jump: fell && p.onGround } }, (p) => fell && p.x > 970 && p.onGround && p.y + p.h <= 761, 6)
    expect(fell).toBe(true)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  it('TEACH: the plugs seal the corridor (no jumping over under the ceiling)', () => {
    const g = stage(100); at(g, 1000, 718)
    const r = drive(g, (p, st) => ({ move: 1, jump: st.t % 0.4 < 0.05 }), (p) => p.x > 1215, 4)
    expect(r.ok).toBe(false)
  })
  it('TEACH: two Max Power shots open the plugs and leave you under the line', () => {
    const g = stage(100); at(g, 1100, 718); g.player.facing = 1
    for (const target of [0, 1]) {
      drive(g, () => ({ beam: true }), () => g.skills.beamCharge >= 2.49, 4)
      drive(g, () => ({}), () => !g.world.breakables[target].alive, 0.5)
      expect(g.world.breakables[target].alive).toBe(false)
      at(g, target === 0 ? 1240 : 1380, 718)
    }
    expect(g.player.volt).toBeLessThan(50)
  })
  it('TEACH: at 30 % you drop into pit 2, the capsules lift you past 50 and the bridge returns', () => {
    const g = stage(30); at(g, 1400, 718)
    let fell = false
    const r = drive(g, (p) => {
      if (p.y > 820) fell = true
      if (!fell) return { move: 1 }
      if (p.volt < 50 || p.x < 1760) return { move: 1 }
      return { move: 1, jump: p.onGround }
    }, (p) => fell && p.x > 1910 && p.onGround && p.y + p.h <= 761, 8)
    expect(fell).toBe(true)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect(g.world.platforms.find((q) => q.x === 1460 && q.minVolt).off).toBe(false)
  })
  it('TWIST: the surge wall holds at 50 % or more, even against double jumps', () => {
    const g = stage(80); at(g, 2600, 718)
    const r = drive(g, (p, st) => { g.player.volt = 80; return { move: 1, jump: p.onGround || (p.vy > -60 && !st.dj && (st.dj = true)) } }, (p) => p.x > 2800, 5)
    expect(r.ok).toBe(false)
  })
  it('TWIST: under the line the wall is gone', () => {
    const g = stage(45); at(g, 2600, 718)
    const r = drive(g, () => ({ move: 1 }), (p) => p.x > 2800, 3)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  it('TEST: the stones carry you across the lethal pit at full Volt', () => {
    const g = stage(100); at(g, 2950, 718)
    // a player's hop: jump near the edge you stand on, steer to the next stone's middle
    const stones = [[3000, 3125], [3195, 3320], [3390, 3515], [3585, 3700]] // [edge to leave, next landing centre]
    const r = drive(g, (p, st) => {
      g.player.volt = 100
      const leg = stones.find(([edge]) => p.cx < edge + 4) || stones[stones.length - 1]
      if (p.onGround) { st.next = null; return { move: 1, jump: p.x + p.w > leg[0] - 30 } }
      const next = st.next && st.next[1] > p.cx - 70 ? st.next : (st.next = stones.find(([, mid]) => mid > p.cx + 20) || stones[stones.length - 1])
      return { move: p.cx < next[1] ? 1 : 0 }
    }, (p) => p.x > 3660 && p.onGround, 6)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  it('TEST: under the line the stones drop you into the pit (a real death)', () => {
    const g = stage(30); at(g, 3020, 718)
    let died = false
    const die = g._die.bind(g); g._die = () => { died = true; die() }
    drive(g, () => ({ move: 1 }), () => died, 4)
    expect(died).toBe(true)
  })
  it('a checkpoint is never taken on a Threshold slab', () => {
    const g = stage(100); at(g, 3100, 718)
    drive(g, () => ({}), () => false, 0.5)
    expect(g.player.onGround).toBe(true)
    expect(g.cp.x < 3000 || g.cp.x > 3640).toBe(true)
  })
  it('FINALE: the overcharge cache tips you OVERPOWERED before the gate turret', () => {
    const g = makeFlatGame(3); g.player.volt = 90; at(g, 3650, 718)
    drive(g, () => ({ move: 1 }), (p) => p.over, 3)
    expect(g.player.over).toBe(true)
  })
})
