// @ts-nocheck — the bot drives engine internals the JS modules do not type
// The ride-in robot (roadmap #1), driven through the REAL Game step: every passage can be ridden to its dock, needs
// the robot to be passed, and cannot strand anyone.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { MECH } from '@/game/volt/mech.js'
import { TUNING } from '@/game/volt/tuning.js'
import { DT, makeGame } from './bossBot'

const STAGES = [5, 9] // stages 4 and 7 in play order (the generator yard, the old stage 1, has its own tests below)

const enter = (i) => {
  const g = makeGame(i); const lv = LEVELS[i], pas = lv.passages[0]
  const m = g.world.mechs[0], p = g.player
  p.x = m.x - 120; p.y = pas.floorY - p.h; p.vx = p.vy = 0
  g.introT = 0
  return { g, p, m, pas }
}
const step = (g, st, c) => {
  g.uiMove = c.move || 0
  g.dbgHold.beam = !!c.beam; g.dbgHold.radial = !!c.radial
  if (c.jump && !st.prevJump) g._jumpInput()
  st.prevJump = !!c.jump
  g._step(DT)
}
/** Drive right, swinging; jump whatever stands in the way, and again at the top of the first jump. */
const driver = (g, st) => {
  const p = g.player, feet = p.y + p.h
  const ahead = g.world.platforms.filter((q) => !q.off && q.x >= p.x + p.w - 4 && q.x < p.x + p.w + 90 && q.y < feet - 8 && q.y + q.h > p.y + 8)
  const top = ahead.length ? Math.min(...ahead.map((q) => q.y)) : null
  if (top != null) st.goal = top
  if (p.onGround) { st.dj = false; return { move: 1, beam: true, jump: top != null && !st.prevJump } }
  const dj = !st.dj && st.goal != null && feet > st.goal - 6 && p.vy > -140 && !st.prevJump
  if (dj) st.dj = true
  return { move: 1, beam: true, jump: dj }
}
const ride = (i) => {
  const e = enter(i), { g, p, m } = e
  const st = { prevJump: false }
  let t = 0, boarded = null, deaths = 0
  const die = g._die.bind(g); g._die = () => { deaths++; die() }
  for (; t < 60 && m.state !== 'spent'; t += DT) {
    step(g, st, p.ride ? driver(g, st) : { move: 1 })
    if (p.ride && boarded == null) boarded = t
  }
  return { ...e, boarded, seconds: t - boarded, deaths }
}

describe('the passages', () => {
  it('the generator yard (out of the old stage 1), stages 2, 4 and 7 each have one', () => {
    for (const l of LEVELS) expect(!!l.mechs?.length, `stage ${l.id}`).toBe([15, 2, 4, 7].includes(l.id))
  })
  for (const i of STAGES) {
    it(`stage ${i + 1}: walking in boards it, and it can be ridden to the dock`, () => {
      const r = ride(i)
      expect(r.boarded, 'boarded').not.toBeNull()
      expect(r.deaths).toBe(0)
      expect(r.m.state, `x=${r.p.x.toFixed(0)} y=${r.p.y.toFixed(0)} dock=${r.m.dock} armor=${r.m.armor}`).toBe('spent')
      expect(r.p.ride).toBeNull()
      expect([r.p.w, r.p.h]).toEqual([34, 42])
      expect(r.g.world.breakables.filter((b) => b.alive && b.x > r.pas.x && b.x < r.pas.x + r.pas.w)).toHaveLength(0)
      console.log(`stage ${i + 1}: ${r.seconds.toFixed(1)} s aboard, armor left ${r.m.armor}/${MECH.armor}`)
    })
    it(`stage ${i + 1}: on foot the steel does not give, not even to a full charge`, () => {
      const { g, p, pas } = enter(i)
      g.world.mechs = []; g.world.enemies = []; g.world.traps = []
      const gate = g.world.breakables.find((b) => b.steel && b.x > pas.x)
      p.x = gate.x - 200; p.y = pas.floorY - p.h
      const st = { prevJump: false }
      for (let t = 0; t < 8; t += DT) { p.volt = 100; step(g, st, { move: 1, jump: t % 0.5 < 0.05, beam: t % 3 < 2.7 }) }
      expect(gate.alive).toBe(true)
      expect(gate.hp).toBe(gate.maxHp)
      // (since 4 Dec 2026 a ball on foot may get PAST it, through the opening over it — gateHole.test.ts — but never through it)
    })
  }
})

// the generator yard (id 15, third in play order since stage 1 was split): two machines, each starting the lift that carries the suit up
describe('the generator yard (stage 3, id 15)', () => {
  const yard = () => {
    const e = enter(2)
    e.g.world.enemies = []; e.g.world.traps = []
    return e
  }
  it('has two generators that only fists smash, each wired to a lift that rests until it falls', () => {
    const { g, pas } = yard()
    const ms = g.world.breakables.filter((b) => b.machine)
    expect(ms.map((m) => m.power).sort()).toEqual(['m1', 'm2'])
    for (const m of ms) {
      expect(m.steel).toBe(true)
      const lift = g.world.platforms.find((q) => q.power === m.power)
      expect(lift, m.power).toBeTruthy()
      expect(lift.x).toBeGreaterThan(pas.x)
      // the lift is still at its base while the generator stands...
      for (let i = 0; i < 240; i++) g.world.update(DT)
      expect(lift.y).toBe(lift._y0)
      // ...and a shot (not a fist) cannot smash it
      g.world.damageBreakable(m, 5000)
      expect(m.alive).toBe(true)
    }
  })
  it('a smashed generator starts its lift, which rides up past what the suit can jump', () => {
    const { g } = yard()
    const m = g.world.breakables.find((b) => b.power === 'm1'), lift = g.world.platforms.find((q) => q.power === 'm1')
    g.world.damageBreakable(m, 5000, 'fist')
    expect(m.alive).toBe(false)
    expect(g.world.powered.m1).toBe(true)
    let top = lift.y
    for (let i = 0; i < 60 * 8; i++) { g.world.update(DT); top = Math.min(top, lift.y) }
    expect(lift._y0 - top).toBeGreaterThan(388) // higher than the suit's own jump
    expect(g.world.powered.m2).toBeFalsy()
  })
  // each lift carries a rider to the ledge it is built for: stand on it, wait for the top, step across
  for (const [power, ledgeV] of [['m1', 560], ['m2', 980]]) {
    it(`lift ${power}: a rider reaches the ledge at ${ledgeV} up`, () => {
      const { g, p, pas } = yard()
      g.world.mechs = []
      const lift = g.world.platforms.find((q) => q.power === power)
      g.world.powered[power] = true
      const goalY = pas.floorY - ledgeV
      const ledge = g.world.platforms.filter((q) => !q.move && !q.wall && q.h === 18 && q.y === goalY && q.x >= lift.x + lift.w - 6 && q.x < lift.x + lift.w + 40)[0]
      expect(ledge, 'a ledge flush with the lift top, next to it').toBeTruthy()
      expect(g.world.platforms.some((q) => q === ledge)).toBe(true)
      p.x = lift.x + lift.w / 2 - p.w / 2; p.y = lift.y - p.h; p.vx = p.vy = 0
      const st = { prevJump: false }
      let reached = false
      for (let t = 0; t < 30 && !reached; t += DT) {
        p.volt = 100
        const near = p.onGround && p._ground === lift && lift.y <= goalY + 30
        step(g, st, { move: near || !p.onGround ? 1 : 0, jump: near })
        if (p.onGround && Math.abs(p.y + p.h - goalY) < 2 && p.x > lift.x + lift.w) reached = true
      }
      expect(reached).toBe(true)
    })
  }
  it('the way on is walled at ground level: the first wall is higher than the suit can climb', () => {
    const { g, pas } = yard()
    const walls = g.world.platforms.filter((q) => q.slick && q.x > pas.x && q.x < pas.x + pas.w && q.h >= 500)
    expect(walls.length).toBeGreaterThanOrEqual(1)
    for (const w of walls) expect(w.h).toBeGreaterThan(388)
  })
  it('a ball that dropped off the deck can step back up (every ledge within a double jump)', () => {
    const { g, pas } = yard()
    const rungs = g.world.platforms.filter((q) => !q.wall && q.h === 18 && q.x > pas.x && q.x < pas.x + pas.w && !q.move).map((q) => pas.floorY - q.y).sort((a, b) => a - b)
    let prev = 0
    for (const r of rungs.filter((r) => r <= 560)) { expect(r - prev, `rung ${r}`).toBeLessThanOrEqual(298); prev = r }
  })
})

describe('the crags need the robot, and never strand the ball', () => {
  const crag = (i) => {
    const e = enter(i)
    e.g.world.mechs = []; e.g.world.enemies = []; e.g.world.breakables = []; e.g.world.traps = []
    return { ...e, c: e.g.world.platforms.find((q) => q.slick && q.h === 320 && q.x > e.pas.x && q.x < e.pas.x + e.pas.w) }
  }
  for (const i of STAGES) {
    it(`stage ${i + 1}: a double jump of the ball falls short`, () => {
      const { g, p, c, pas } = crag(i)
      p.x = c.x - 150; p.y = pas.floorY - p.h
      const st = { prevJump: false }
      let air = false, topped = false
      for (let t = 0; t < 6; t += DT) {
        p.volt = 100
        const again = !p.onGround && p.vy > -40 && !air
        if (again) air = true
        if (p.onGround) air = false
        step(g, st, { move: 1, jump: (p.onGround && t % 0.2 < 0.1) || again })
        if (p.onGround && p.y + p.h <= c.y + 1) topped = true
      }
      expect(topped).toBe(false)
    })
    it(`stage ${i + 1}: from the far side the ball climbs back on its own`, () => {
      const { g, p, c, pas } = crag(i)
      const crags = g.world.platforms.filter((q) => q.x > pas.x && q.x < pas.x + pas.w && q.y < pas.floorY - 100 && !q.wall || ((q.slick && q.h >= 320 && q.h < 700 || q.gateHole) && q.x > pas.x && q.x < pas.x + pas.w))
      const right = Math.max(...crags.map((q) => q.x + q.w))
      p.x = right + 120; p.y = pas.floorY - p.h
      const st = { prevJump: false }
      let air = false
      for (let t = 0; t < 20 && p.x > c.x - 60; t += DT) {
        p.volt = 100
        const feet = p.y + p.h
        const ahead = g.world.platforms.some((q) => q.x + q.w <= p.x + 4 && q.x + q.w > p.x - 40 && q.y < feet - 8 && q.y > feet - 300)
        const above = g.world.platforms.some((q) => q.y < feet - 8 && q.y > feet - 300 && q.x + q.w <= p.x + 4 && q.x + q.w > p.x - 80)
        const again = !p.onGround && p.vy > -40 && !air
        if (again) air = true
        if (p.onGround) air = false
        step(g, st, { move: -1, jump: (p.onGround && (ahead || above)) || again })
      }
      expect(p.x, `stuck at x=${p.x.toFixed(0)} y=${p.y.toFixed(0)}`).toBeLessThanOrEqual(c.x - 60)
    })
  }
})

describe('riding', () => {
  const aboard = () => {
    const e = enter(2), st = { prevJump: false }
    for (let t = 0; t < 3 && !e.p.ride; t += DT) step(e.g, st, { move: 1 })
    expect(e.p.ride).toBe(e.m)
    e.g.world.enemies = []
    for (let t = 0; t < 0.5; t += DT) step(e.g, st, {})
    return { ...e, st }
  }
  const apex = (p, g, st) => {
    const y0 = p.y
    let best = y0, again = false
    step(g, st, { jump: true })
    for (let t = 0; t < 2; t += DT) {
      const dj = !again && p.vy > -10
      if (dj) again = true
      step(g, st, { jump: dj })
      best = Math.min(best, p.y)
    }
    return y0 - best
  }
  it('jumps about 30 % higher than the ball, with a double jump', () => {
    const a = aboard()
    const suit = apex(a.p, a.g, a.st)
    const b = makeGame(0); b.world.enemies = []
    const st = { prevJump: false }
    for (let t = 0; t < 1; t += DT) step(b, st, {})
    const ball = apex(b.player, b, st)
    expect(suit / ball).toBeGreaterThan(1.22)
    expect(suit / ball).toBeLessThan(1.38)
  })
  it('a hit wears the armor, never the Volt', () => {
    const { g, p, m } = aboard()
    const volt = p.volt
    p.invuln = 0
    expect(p.hit(TUNING.trapDrain)).toBe(false)
    expect(m.armor).toBe(MECH.armor - 1)
    expect(p.volt).toBe(volt)
    expect(g.stats.hits).toBe(0)
  })
  it('the burst button hops out; the suit waits and takes the ball back', () => {
    const { g, p, m, st } = aboard()
    // not in the first second aboard (a burst-spamming thumb would hop straight back out — playtest-flaws)
    step(g, st, { radial: true })
    expect(p.ride).toBe(m)
    step(g, st, {})
    for (let t = 0; t < 1; t += DT) step(g, st, {})
    step(g, st, { radial: true })
    expect(p.ride).toBeNull()
    expect(m.state).toBe('parked')
    // the held button does not charge a burst
    for (let t = 0; t < 0.4; t += DT) step(g, st, { radial: true })
    expect(g.skills.radialActive).toBeFalsy()
    // it comes down in the suit again only after leaving it
    for (let t = 0; t < 0.6; t += DT) step(g, st, { move: -1 })
    for (let t = 0; t < 1.5 && !p.ride; t += DT) step(g, st, { move: 1 })
    expect(p.ride).toBe(m)
  })
  it('a wrecked suit throws the ball out and comes back where it stood', () => {
    const { g, p, m, st } = aboard()
    for (let k = 0; k < MECH.armor; k++) { p.invuln = 0; p.dashing = false; p.hit(5) }
    step(g, st, {})
    expect(p.ride).toBeNull()
    expect(m.state).toBe('broken')
    p.x = m.home.x - 400
    for (let t = 0; t < MECH.reboot + 0.2; t += DT) step(g, st, {})
    expect(m.state).toBe('parked')
    expect([m.x, m.armor]).toEqual([m.home.x, MECH.armor])
  })
  it('no checkpoint inside the passage, and a respawn puts the suit back', () => {
    const { g, p, m, st } = aboard()
    const cp = { ...g.cp }
    for (let t = 0; t < 1; t += DT) step(g, st, { move: 1 })
    expect(g.cp).toEqual(cp)
    g._die()
    expect(p.ride).toBeNull()
    expect([p.w, p.h]).toEqual([34, 42])
    expect(m.state).toBe('parked')
    expect(m.x).toBe(m.home.x)
  })
})

describe('a lost suit never strands the ball at a steel barricade', () => {
  const steelStages = LEVELS.map((l, i) => [i, l]).filter(([, l]) => l.mechs?.length && l.breakables?.some((b) => b.steel))
  it('there are steel stages to guard (the generator yard, id 15, and 4, 7)', () => { expect(steelStages.map(([, l]) => l.id)).toEqual([15, 4, 7]) })
  for (const [i, l] of steelStages) {
    it(`stage ${l.id}: a suit wrecked beyond a barricade is back beside the next one, not at its start`, () => {
      const g = makeGame(i), w = g.world, p = g.player
      g.introT = 0
      const m = w.mechs[0]
      const gates = w.breakables.filter((b) => b.steel && b.x > m.min && b.x < m.dock).sort((a, b) => a.x - b.x)
      expect(gates.length).toBeGreaterThan(0)
      // the ball stands just before the LAST barricade, the suit is lost on the way
      const last = gates[gates.length - 1]
      p.x = last.x - 200; p.y = m.y; p.vx = p.vy = 0
      m.state = 'broken'; m.reboot = 0.01; m.x = p.x - 300
      for (let t = 0; t < 1; t += DT) g._step(DT)
      expect(m.state, 'the suit is parked again').toBe('parked')
      expect(Math.abs(m.x - p.x), 'within a short walk of the ball').toBeLessThan(400)
      expect(m.x, 'on the near side of the barricade').toBeLessThan(last.x)
    })
    it(`stage ${l.id}: a suit wrecked for good comes back when the ball stands at a barricade that is still up`, () => {
      const g = makeGame(i), w = g.world, p = g.player
      g.introT = 0
      const m = w.mechs[0], gate = w.breakables.find((b) => b.steel && b.x > m.min && b.x < m.dock)
      m.state = 'wrecked'
      p.x = gate.x - 200; p.y = m.y; p.vx = p.vy = 0
      for (let t = 0; t < MECH.reboot + 1; t += DT) g._step(DT)
      expect(m.state).toBe('parked')
    })
  }
})

describe('a shot that bounces off a shield', () => {
  it('shows the painted ✗ over the foe (the static yard shielded walker): a shot only grazes it, a burst gets through', () => {
    const g = makeGame(1), w = g.world
    const e = w.enemies.find((q) => q.type === 'shielded' && q.maxHp > 20)
    expect(e.shield).toBe(true)
    const hp0 = e.hp
    w.damageEnemy(e, 10, 'beam')
    expect(e.xMark).toBeGreaterThan(0)
    expect(hp0 - e.hp).toBeCloseTo(10 * TUNING.shieldLeak) // a graze: a fraction of the shot, never nothing (owner, 3 Dec 2026)
    for (let t = 0; t < 1.2; t += DT) { e.xMark = Math.max(0, e.xMark - DT); e.xAge += DT }
    expect(e.xMark).toBe(0)
    const hp1 = e.hp
    w.damageEnemy(e, 10, 'radial') // (skills.js pops the shield itself, then the burst's damage lands in full)
    expect(hp1 - e.hp).toBe(10)
  })
})

describe('the robot takes the hit, the hero does not say OUCH', () => {
  it('a hit on the suit shakes and flashes but sends no OUCH callout; a hit on the ball does', () => {
    const { g, p, m } = enter(2)
    const said: string[] = []
    g.juice.say = (k: string) => said.push(k)
    g.juice.hit(p.cx, p.cy, true)
    expect(said).toEqual([])
    g.juice.hit(p.cx, p.cy)
    expect(said).toEqual(['ouch'])
    // through the real step: aboard, a hit wears the armor and says nothing
    said.length = 0
    g.world.mechs[0].state = 'parked'
    p.x = m.x + 10; p.y = m.y; for (let t = 0; t < 1; t += DT) g._step(DT)
    expect(p.ride).toBeTruthy()
    p.invuln = 0; p.hit(10)
    for (let t = 0; t < 0.2; t += DT) g._step(DT)
    expect(said).not.toContain('ouch')
  })
})
