// @ts-nocheck
// Stage 5, SEALED VAULT: the OVERPOWERED dash phases the vault seals and
// nothing else does. Driven on the real engine step (capsules, OVERPOWERED
// entry and drain, the dash) so the economy is tested with the geometry.
import { describe, expect, it } from 'vitest'
import { climb, makeFlatGame } from './bossBot'

const DT = 1 / 120
const drive = (g, policy, done, maxT = 8) => {
  const st = { t: 0, prev: false, prevDash: false }
  for (; st.t < maxT; st.t += DT) {
    const c = policy(g.player, st, g) || {}
    g.uiMove = c.move || 0
    if (c.jump && !st.prev) g._jumpInput()
    if (c.dash && !st.prevDash) g._dashInput()
    st.prev = !!c.jump; st.prevDash = !!c.dash
    g._step(DT)
    if (g.phase !== 'playing') break
    if (done(g.player, g)) return { ok: true, t: +st.t.toFixed(2) }
  }
  return { ok: false, x: Math.round(g.player.x), y: Math.round(g.player.y), volt: Math.round(g.player.volt), over: g.player.over }
}
const stage = () => { const g = makeFlatGame(7); g.introT = 0; return g }
const at = (g, x, y, volt) => { const p = g.player; p.x = x; p.y = y; p.vx = p.vy = 0; if (volt != null) p.volt = volt }

describe('stage 5 Sealed Vault', () => {
  it('no enemy or capsule carpet near spawn; at most ~14 placed capsules over its 6200 units', () => {
    const g = stage()
    expect(g.world.enemies.every((e) => e.x > 900)).toBe(true)
    expect(g.world.capsules.length).toBeLessThanOrEqual(14)
  })
  it('TEACH: the first seal holds without OVERPOWERED, whatever you try', () => {
    const g = stage(); g.world.capsules = []
    const r = drive(g, (p, st) => ({ move: 1, jump: st.t % 0.5 < 0.05, dash: st.t % 0.7 < 0.05 }), (p) => p.x > 710, 4)
    expect(r.ok).toBe(false)
  })
  it('TEACH: the two capsules tip you OVERPOWERED and the dash phases the seal', () => {
    const g = stage()
    const r = drive(g, (p) => ({ move: 1, dash: p.over && p.x > 560 }), (p) => p.x > 710, 5)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  const maxShot = (g) => {
    drive(g, () => ({}), () => false, 0.05)
    g.dbgHold.beam = true; drive(g, () => ({}), () => g.skills.beamCharge >= 2.49, 4)
    g.dbgHold.beam = false; drive(g, () => ({}), () => false, 0.1)
  }
  it('TWIST: a Max Power shot from the zig-zag ledge above kills the turret', () => {
    const g = stage(); const turret = g.world.enemies.find((e) => e.type === 'shooter'); turret.shootT = 99
    g.world.enemies = [turret]
    at(g, 1200, 540 - g.player.h, 100); g.player.facing = 1
    maxShot(g)
    expect(turret.alive).toBe(false)
  })
  it('TWIST: the same shot from the floor passes under it', () => {
    const g = stage(); const turret = g.world.enemies.find((e) => e.type === 'shooter'); turret.shootT = 99
    g.world.enemies = [turret]
    at(g, 1100, 1040 - g.player.h, 100); g.player.facing = 1
    maxShot(g)
    expect(turret.alive).toBe(true)
  })
  it('TEST: the high-road cache opens the window and the run reaches the final seal in time', () => {
    const g = stage(); at(g, 1710, 520 - g.player.h, 60)
    g.world.enemies = g.world.enemies.filter((e) => e.x > 2200) // the gate-floor gauntlet stays
    const r = drive(g, (p) => ({ move: 1, dash: p.over && p.x > 2480 && p.x < 2600 && p.onGround }), (p) => p.x > 2730, 10)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  it('TEST: a plain dash (no overcharge) passes the thin phase-walls; walking never does', () => {
    const g = stage(); at(g, 2400, 1040 - g.player.h, 100); g.world.enemies = []
    const r = drive(g, (p, st) => ({ move: 1, dash: st.t % 0.7 < 0.05 }), (p) => p.x > 2730, 6)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    const g2 = stage(); at(g2, 2400, 1040 - g2.player.h, 100); g2.world.enemies = []
    expect(drive(g2, () => ({ move: 1 }), (p) => p.x > 2730, 4).ok).toBe(false)
  })
  it('DEVELOP: the mover carries you over the pit to the mid floor', () => {
    const g = stage(); g.world.enemies = []; at(g, 700, 1040 - g.player.h, 100)
    const mover = g.world.platforms.find((q) => q.move)
    const r = drive(g, (p, st) => {
      if (p._ground === mover) { st.on = true; return { move: mover.x > 990 ? 1 : 0, jump: mover.x > 990 } }
      if (st.on) return { move: 1 }
      return { move: mover.x < 800 && mover.dx < 0.5 ? 1 : 0, jump: p.onGround && p.x > 730 && mover.x < 800 }
    }, (p) => p.x > 1060 && p.onGround && p.y + p.h <= 1041, 12)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
  it('TWIST: the zig-zag climbs to the top landing', () => {
    const g = stage(); g.world.enemies = []; at(g, 1450, 1040 - g.player.h, 100)
    const steps = [{ x: 1380, y: 900, w: 150 }, { x: 1180, y: 780, w: 150 }, { x: 1380, y: 660, w: 150 }, { x: 1180, y: 540, w: 150 }, { x: 1300, y: 420, w: 320 }]
    const r = drive(g, (p, st) => { p.volt = 100; return climb(g, st, steps) || { move: 0 } }, (p) => p.onGround && p.y + p.h <= 421 && p.x > 1300, 15)
    expect(r.ok, JSON.stringify(r)).toBe(true)
  })
})
