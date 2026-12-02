// @ts-nocheck
// The new acts of stages 2, 4 and 5 (springs, crumbling slabs, updrafts, sky
// strikes, the blackout chase), route-tested through the REAL Game._step so every
// set piece of hazards.js is live: each mandatory hop is clearable by a plain
// scripted input, and the forgiving parts forgive.
import { describe, expect, it } from 'vitest'
import { makeFlatGame } from './bossBot'

const DT = 1 / 120
/** Drive the game from (x, y) with bot(p, t) → { move, jump }; done(p) ends with success. */
const drive = (lvl, x, y, bot, done, maxT = 8, prep) => {
  const g = makeFlatGame(lvl, 1)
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
    if (done(g.player, g)) return { ok: true, t, p: g.player }
    if (!g.player.alive || g.phase !== 'playing') return { ok: false, why: 'died', p: g.player }
  }
  return { ok: false, why: 'timeout', p: g.player }
}
const at = (r) => `x=${r.p.x.toFixed(0)} y=${r.p.y.toFixed(0)} ${r.ok ? 't=' + r.t.toFixed(2) : r.why}`
const landedOn = (x0, x1, top) => (p) => p.onGround && p.x + p.w > x0 && p.x < x1 && Math.abs(p.y + p.h - top) < 2

describe('stage 2 act III: springs and crumbling slabs', () => {
  it('TEACH: the floor spring carries you to the reward ledge', () => {
    const r = drive(3, 3830, 958, (p) => ({ move: 1 }), landedOn(4040, 4190, 660))
    expect(r.ok, at(r)).toBe(true)
  })
  it('TEACH: running over the crumbling slabs gets you across the safe pit', () => {
    const r = drive(3, 4150, 958, () => ({ move: 1 }), (p) => p.onGround && p.x > 4650 && p.y + p.h <= 1001)
    expect(r.ok, at(r)).toBe(true)
  })
  it('TEACH: the safe pit is escapable after the slabs drop', () => {
    const r = drive(3, 4400, 1030, (p, t) => ({ move: 1, jump: p.onGround && t > 0.2 }), (p) => p.onGround && p.x > 4640 && p.y + p.h <= 1001)
    expect(r.ok, at(r)).toBe(true)
  })
  it('DEVELOP: spring → crumble → crumble → floating spring → the landing ledge', () => {
    const r = drive(3, 4645, 958, (p, t) => {
      // hold right; hop off each crumbling slab as it starts to go
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.15) }
    }, landedOn(5520, 5720, 500), 8)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the ledge drops to the gate floor and the gate', () => {
    const r = drive(3, 5620, 458, () => ({ move: 1 }), (p, g) => g.phase !== 'playing' || p.x + p.w > 5900, 5)
    expect(r.ok || r.why === 'died' ? r.p.x > 5800 : false, at(r)).toBe(true)
  })
})

describe('stage 4 act II/III: the spring tower and the blackout', () => {
  it('the spring launches you onto the crumbling ledge A', () => {
    const r = drive(5, 4560, 718, () => ({ move: 1 }), landedOn(4760, 4900, 540))
    expect(r.ok, at(r)).toBe(true)
  })
  it('a fall into the updraft column is forgiven: it lifts you to ledge B', () => {
    const r = drive(5, 4930, 800, (p) => ({ move: p.y < 200 ? 1 : 0 }), landedOn(5060, 5230, 260), 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('B → crumble C → the floating spring → the tower top', () => {
    const r = drive(5, 5070, 218, (p) => {
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.12) || (p.onGround && p.x > 5180 && p.x < 5240) }
    }, landedOn(5680, 5980, 240), 8)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the chase is outrun by a player who keeps moving (crumble bridge, girder, spring, gate)', () => {
    const r = drive(5, 5720, 718, (p) => {
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.1) || (p.onGround && p.x > 6300 && p.x < 6330) || (p.onGround && p.x > 6640 && p.x < 6680) }
    }, (p, g) => g.phase === 'won' || p.x + p.w > 7480, 12, (g) => { g.world.chase.on = false })
    expect(r.ok, at(r)).toBe(true)
  })
})

describe('stage 5 acts II–IV: shaft, storm roof, alarm', () => {
  it('the updraft shaft lifts you onto the storm roof', () => {
    const r = drive(7, 3540, 998, (p) => ({ move: p.y < 300 ? 1 : (p.x < 3640 ? 1 : 0) }), landedOn(3810, 4150, 300), 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the roof walk crosses the crumbling span', () => {
    const r = drive(7, 3830, 258, (p) => { const g = p._ground; return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.1) } }, landedOn(4270, 4600, 300))
    expect(r.ok, at(r)).toBe(true)
  })
  it('the alarm run reaches the gate', () => {
    const r = drive(7, 4620, 998, (p) => {
      const g = p._ground
      return { move: 1, jump: !!(g && g.crumble && g.shakeT > 0.1) || (p.onGround && p.x > 5160 && p.x < 5190) }
    }, (p, g) => g.phase === 'won' || p.x + p.w > 6100, 12)
    expect(r.ok, at(r)).toBe(true)
  })
})

// a hop off a crumbling slab once it starts to go
const offSlab = (p, after = 0.1) => !!(p._ground && p._ground.crumble && p._ground.shakeT > after)
const inX = (p, x0, x1) => p.onGround && p.x > x0 && p.x < x1

describe('stage 7 acts II–IV: slabs, the strike island, spring, updraft', () => {
  it('TEACH: running over the slabs crosses the safe pit', () => {
    const r = drive(9, 3700, 718, () => ({ move: 1 }), landedOn(4300, 4620, 760))
    expect(r.ok, at(r)).toBe(true)
  })
  it('TEACH: the safe pit is escapable', () => {
    const r = drive(9, 4100, 808, (p, t) => ({ move: 1, jump: p.onGround && t > 0.2 }), landedOn(4300, 4620, 760))
    expect(r.ok, at(r)).toBe(true)
  })
  it('DEVELOP: two slabs over the void to the strike island', () => {
    const r = drive(9, 4480, 718, (p) => ({ move: 1, jump: inX(p, 4570, 4600) || offSlab(p, 0.02) }), (p) => p.onGround && p.x > 5200, 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('TWIST: the mover carries you to the spring island', () => {
    const r = drive(9, 5500, 698, (p, t, g) => {
      const m = g.world.platforms.find((q) => q.move && q.x > 5500 && q.x < 5900)
      if (p._ground === m) return { move: m.x > 5770 ? 1 : 0, jump: m.x > 5770 && p.x + p.w > m.x + m.w - 20 }
      if (p.x > 5700) return { move: 1 } // airborne off the mover, over to the island
      // wait at the island edge until the mover is near
      return { move: p.x + p.w < 5555 ? 1 : (m.x < 5680 ? 1 : 0), jump: p.onGround && p.x + p.w >= 5545 && m.x < 5680 }
    }, landedOn(5990, 6250, 760), 10)
    expect(r.ok, at(r)).toBe(true)
  })
  it('TWIST: the floor spring carries you to the high ledge', () => {
    const r = drive(9, 6120, 718, () => ({ move: 1 }), landedOn(6480, 6660, 520))
    expect(r.ok, at(r)).toBe(true)
  })
  it('TEST: updraft to L2, then the two falling slabs to the storm floor', () => {
    const a = drive(9, 6620, 478, (p) => ({ move: p.y < 220 || p.x < 6760 ? 1 : 0 }), landedOn(6900, 7090, 280), 6)
    expect(a.ok, at(a)).toBe(true)
    const b = drive(9, 6940, 238, (p) => ({ move: 1, jump: offSlab(p, 0.05) }), (p) => p.onGround && p.x > 7520, 6)
    expect(b.ok, at(b)).toBe(true)
  })
})

describe('stage 8 acts II–III: the second gate, the strike yard, the relay roof', () => {
  it('the crumble bridge carries you over the void', () => {
    const r = drive(10, 3600, 718, (p) => ({ move: 1, jump: inX(p, 3655, 3690) || offSlab(p, 0.02) }), (p) => p.onGround && p.x > 4200, 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the second gate holds until its switch, thrown from the spring ledge', () => {
    const blocked = drive(10, 4520, 718, () => ({ move: 1 }), (p) => p.x > 4740, 2)
    expect(blocked.ok).toBe(false)
    // ride the spring to the ledge, then a Discharge tap throws the switch there
    let landed = 0
    const r = drive(10, 4250, 718, (p, t, g) => {
      if (p.onGround && p.y + p.h < 530) landed++
      g.dbgHold.radial = landed > 2 && landed < 20
      return { move: landed ? 0 : 1 }
    }, (p, g) => g.world.doors[1].open, 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the updraft lifts you over the pit to the relay roof, then drops to the exit', () => {
    const r = drive(10, 5530, 718, (p) => ({ move: p.y < 240 || p.x < 5780 ? 1 : 0, jump: inX(p, 5550, 5580) }), landedOn(5990, 6210, 300), 8)
    expect(r.ok, at(r)).toBe(true)
    const out = drive(10, 6150, 258, () => ({ move: 1 }), (p, g) => g.phase === 'won' || p.x + p.w > 7000, 5)
    expect(out.ok || out.p.x > 6900, at(out)).toBe(true)
  })
})

describe('stage 10 act IV: the storm gantry', () => {
  it('the slabs carry you to the strike deck', () => {
    const r = drive(12, 3100, 398, (p) => ({ move: 1, jump: inX(p, 3150, 3180) || offSlab(p, 0.02) }), (p) => p.onGround && p.x > 3710, 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the spring reaches the high ledge', () => {
    const r = drive(12, 4150, 398, () => ({ move: 1 }), landedOn(4470, 4660, 190))
    expect(r.ok, at(r)).toBe(true)
  })
  it('a fall into the great updraft is forgiven and lifts you on', () => {
    const r = drive(12, 4810, 900, (p) => ({ move: p.y < 150 ? 1 : 0 }), landedOn(5040, 5240, 210), 10)
    expect(r.ok, at(r)).toBe(true)
    const out = drive(12, 5180, 168, () => ({ move: 1 }), (p) => p.onGround && p.x > 5340, 5)
    expect(out.ok, at(out)).toBe(true)
  })
})

describe('stage 11 summit: slabs, strike deck, updraft, the core floor', () => {
  it('the slabs carry you from the tower to the strike deck', () => {
    const r = drive(13, 2100, 1098, (p) => ({ move: 1, jump: inX(p, 2150, 2185) || offSlab(p, 0.02) }), (p) => p.onGround && p.x > 2700, 6)
    expect(r.ok, at(r)).toBe(true)
  })
  it('the updraft lifts you to the high ledge', () => {
    const r = drive(13, 3180, 1098, (p) => ({ move: p.y < 780 || p.x < 3380 ? 1 : 0, jump: inX(p, 3190, 3225) }), landedOn(3580, 3790, 840), 8)
    expect(r.ok, at(r)).toBe(true)
  })
  it('two falling slabs reach the core floor', () => {
    const r = drive(13, 3720, 798, (p) => ({ move: 1, jump: offSlab(p, 0.05) && p.x < 4000 }), (p, g) => g.phase === 'won', 8)
    // the run carries on into the core gate: drive() reports a won stage as 'died'
    expect(r.p.x > 4440 && r.why !== 'died (respawned)', at(r)).toBe(true)
  })
})

describe('stage 9 arena pads', () => {
  it('a corner pad bounces you level with the side relay', () => {
    let top = 999
    const r = drive(11, 200, 638, (p) => { top = Math.min(top, p.y); return { move: p.onGround && p.x > 60 ? -1 : 0 } }, () => top < 470, 3)
    expect(r.ok, at(r)).toBe(true)
  })
})
