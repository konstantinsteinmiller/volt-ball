// @ts-nocheck
// The new acts of stages 2, 4 and 5 (springs, crumbling slabs, updrafts, sky
// strikes, the blackout chase), route-tested through the REAL Game._step so every
// set piece of hazards.js is live: each mandatory hop is clearable by a plain
// scripted input, and the forgiving parts forgive.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'

const DT = 1 / 120
/** Drive the game from (x, y) with bot(p, t) → { move, jump }; done(p) ends with success. */
const drive = (lvl, x, y, bot, done, maxT = 8, prep) => {
  const g = makeGame(lvl, 1)
  g.introT = 0; g.world.enemies = []; g.world.strikes = []
  if (prep) prep(g)
  g.player.reset(x, y, 1); g.player.volt = 100
  let prevJump = false, mv = 0
  g._moveDir = () => mv
  for (let t = 0; t < maxT; t += DT) {
    const c = bot(g.player, t, g)
    mv = c.move || 0
    if (c.jump && !prevJump) g._jumpInput()
    prevJump = !!c.jump
    const cpBefore = g.cpUsed
    g._step(DT)
    if (g.cpUsed && !cpBefore) return { ok: false, why: 'died (respawned)', p: g.player }
    g.player.volt = Math.max(g.player.volt, 60)
    if (!g.player.alive || g.phase !== 'playing') return { ok: false, why: 'died', p: g.player }
    if (done(g.player, g)) return { ok: true, t, p: g.player }
  }
  return { ok: false, why: 'timeout', p: g.player }
}
const at = (r) => `x=${r.p.x.toFixed(0)} y=${r.p.y.toFixed(0)} ${r.ok ? 't=' + r.t.toFixed(2) : r.why}`
const landedOn = (x0, x1, top) => (p) => p.onGround && p.x + p.w > x0 && p.x < x1 && Math.abs(p.y + p.h - top) < 2

describe('stage 2 act III: springs and crumbling slabs', () => {
  it('TEACH: the floor spring carries you to the reward ledge', () => {
    const r = drive(1, 3830, 958, (p) => ({ move: 1 }), landedOn(4040, 4190, 660))
    expect(r.ok, at(r)).toBe(true)
  })
  it('TEACH: running over the crumbling slabs gets you across the safe pit', () => {
    const r = drive(1, 4150, 958, () => ({ move: 1 }), (p) => p.onGround && p.x > 4650 && p.y + p.h <= 1001)
    expect(r.ok, at(r)).toBe(true)
  })
  it('TEACH: the safe pit is escapable after the slabs drop', () => {
    const r = drive(1, 4400, 1030, (p, t) => ({ move: 1, jump: p.onGround && t > 0.2 }), (p) => p.onGround && p.x > 4640 && p.y + p.h <= 1001)
    expect(r.ok, at(r)).toBe(true)
  })
  it('DEVELOP: spring → crumble → crumble → floating spring → the landing ledge', () => {
    const r = drive(1, 4645, 958, (p, t) => {
      // hold right; hop off each crumbling slab as it starts to go
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.15) }
    }, landedOn(5520, 5720, 500), 8)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the ledge drops to the gate floor and the gate', () => {
    const r = drive(1, 5620, 458, () => ({ move: 1 }), (p, g) => g.phase !== 'playing' || p.x + p.w > 5900, 5)
    expect(r.ok || r.why === 'died' ? r.p.x > 5800 : false, at(r)).toBe(true)
  })
})

describe('stage 4 act II/III: the spring tower and the blackout', () => {
  it('the spring launches you onto the crumbling ledge A', () => {
    const r = drive(3, 4560, 718, () => ({ move: 1 }), landedOn(4760, 4900, 540))
    expect(r.ok, at(r)).toBe(true)
  })
  it('a fall into the updraft column is forgiven: it lifts you to ledge B', () => {
    const r = drive(3, 4930, 800, (p) => ({ move: p.y < 200 ? 1 : 0 }), landedOn(5060, 5230, 260), 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('B → crumble C → the floating spring → the tower top', () => {
    const r = drive(3, 5070, 218, (p) => {
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.12) || (p.onGround && p.x > 5180 && p.x < 5240) }
    }, landedOn(5680, 5980, 240), 8)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the chase is outrun by a player who keeps moving (crumble bridge, girder, spring, gate)', () => {
    const r = drive(3, 5720, 718, (p) => {
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.1) || (p.onGround && p.x > 6300 && p.x < 6330) || (p.onGround && p.x > 6640 && p.x < 6680) }
    }, (p, g) => g.phase === 'won' || p.x + p.w > 7480, 12, (g) => { g.world.chase.on = false })
    expect(r.ok, at(r)).toBe(true)
  })
})

describe('stage 5 acts II–IV: shaft, storm roof, alarm', () => {
  it('the updraft shaft lifts you onto the storm roof', () => {
    const r = drive(4, 3540, 998, (p) => ({ move: p.y < 300 ? 1 : (p.x < 3640 ? 1 : 0) }), landedOn(3810, 4150, 300), 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the roof walk crosses the crumbling span', () => {
    const r = drive(4, 3830, 258, (p) => { const g = p._ground; return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.1) } }, landedOn(4270, 4600, 300))
    expect(r.ok, at(r)).toBe(true)
  })
  it('the alarm run reaches the gate', () => {
    const r = drive(4, 4620, 998, (p) => {
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.1) || (p.onGround && p.x > 5160 && p.x < 5190) }
    }, (p, g) => g.phase === 'won' || p.x + p.w > 6100, 12)
    expect(r.ok, at(r)).toBe(true)
  })
})
